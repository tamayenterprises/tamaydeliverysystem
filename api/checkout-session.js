import Stripe from 'stripe'
import { medianDeliveryQuote } from './delivery-price.js'

const categories = new Set(['box', 'envelope', 'furniture', 'appliance', 'construction', 'other'])
const preferences = new Set([
  '',
  'earliest_available',
  'morning',
  'afternoon',
  'evening',
  'specific_two_hour_window',
  'specific_date',
  'appointment_delivery',
])

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) {
    const error = new Error('Card checkout is not configured. Add STRIPE_SECRET_KEY on the server.')
    error.status = 503
    throw error
  }
  return new Stripe(key)
}

function numberValue(value, fallback = 0) {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function quoteFromBody(body) {
  const category = body?.category
  const preference = body?.preference ?? ''
  const miles = numberValue(body?.miles)
  const weightPounds = numberValue(body?.weightPounds)
  const pickupAddress = typeof body?.pickupAddress === 'string' ? body.pickupAddress.trim() : ''
  const destinationAddress = typeof body?.destinationAddress === 'string' ? body.destinationAddress.trim() : ''

  if (!categories.has(category)) throw Object.assign(new Error('Choose a package category before checkout.'), { status: 400 })
  if (!preferences.has(preference)) throw Object.assign(new Error('Choose a delivery preference before checkout.'), { status: 400 })
  if (miles < 0 || miles > 3000) throw Object.assign(new Error('The delivery distance cannot be priced.'), { status: 400 })
  if (weightPounds <= 0 || weightPounds > 20000) throw Object.assign(new Error('Enter a package weight before checkout.'), { status: 400 })
  if (!pickupAddress || !destinationAddress) throw Object.assign(new Error('Choose a pickup and destination before checkout.'), { status: 400 })

  return {
    pickupAddress,
    destinationAddress,
    quote: medianDeliveryQuote({
      miles,
      category,
      weightPounds,
      lengthInches: numberValue(body.lengthInches),
      widthInches: numberValue(body.widthInches),
      heightInches: numberValue(body.heightInches),
      preference,
      specialHandling: typeof body.specialHandling === 'string' ? body.specialHandling : '',
    }),
  }
}

function siteOrigin(request) {
  const origin = request.headers.get('origin')
  if (origin) return origin
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return 'http://localhost:5173'
}

function randomLetters(length) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')
}

function errorResponse(cause) {
  const message = cause instanceof Error ? cause.message : 'Checkout could not be started.'
  const status = cause && typeof cause === 'object' && 'status' in cause ? cause.status : 400
  return Response.json({ error: message }, { status })
}

export async function POST(request) {
  try {
    const body = await request.json()
    const { quote, pickupAddress, destinationAddress } = quoteFromBody(body)
    const stripe = stripeClient()
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      ui_mode: 'embedded_page',
      integration_identifier: `tamay_delivery_${randomLetters(8)}`,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: quote.totalCents,
            product_data: {
              name: 'Tamay delivery',
              description: `${pickupAddress} to ${destinationAddress}`.slice(0, 500),
            },
          },
        },
      ],
      name_collection: { individual: { enabled: true } },
      phone_number_collection: { enabled: true },
      billing_address_collection: 'required',
      return_url: `${siteOrigin(request)}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        pickup_address: pickupAddress.slice(0, 500),
        destination_address: destinationAddress.slice(0, 500),
      },
    })

    if (!session.client_secret) throw new Error('Stripe did not return a checkout session.')
    return Response.json({ clientSecret: session.client_secret, totalCents: quote.totalCents })
  } catch (cause) {
    return errorResponse(cause)
  }
}

export async function GET(request) {
  try {
    const sessionId = new URL(request.url).searchParams.get('session_id')
    if (!sessionId || !sessionId.startsWith('cs_')) {
      return Response.json({ error: 'Missing checkout session.' }, { status: 400 })
    }
    const session = await stripeClient().checkout.sessions.retrieve(sessionId)
    return Response.json({
      status: session.status,
      paymentStatus: session.payment_status,
      amountTotal: session.amount_total,
    })
  } catch (cause) {
    return errorResponse(cause)
  }
}

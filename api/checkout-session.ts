import Stripe from 'stripe'
import { medianDeliveryQuote } from '../src/modules/customer/services/quote'
import type { DeliveryPreference, PackageCategory } from '../src/modules/customer/types/deliveryRequest'

const categories = new Set<PackageCategory>([
  'box',
  'envelope',
  'furniture',
  'appliance',
  'construction',
  'other',
])

const preferences = new Set<DeliveryPreference | ''>([
  '',
  'earliest_available',
  'morning',
  'afternoon',
  'evening',
  'specific_two_hour_window',
  'specific_date',
  'appointment_delivery',
])

type CheckoutBody = {
  miles?: unknown
  category?: unknown
  weightPounds?: unknown
  lengthInches?: unknown
  widthInches?: unknown
  heightInches?: unknown
  preference?: unknown
  specialHandling?: unknown
  pickupAddress?: unknown
  destinationAddress?: unknown
}

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) {
    throw new Error('Card checkout is not configured. Add STRIPE_SECRET_KEY on the server.')
  }
  return new Stripe(key)
}

function numberValue(value: unknown, fallback = 0) {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function quoteFromBody(body: CheckoutBody) {
  const category = body.category
  const preference = body.preference ?? ''
  const miles = numberValue(body.miles)
  const weightPounds = numberValue(body.weightPounds)
  const pickupAddress = typeof body.pickupAddress === 'string' ? body.pickupAddress.trim() : ''
  const destinationAddress = typeof body.destinationAddress === 'string' ? body.destinationAddress.trim() : ''

  if (!categories.has(category as PackageCategory)) {
    throw new Error('Choose a package category before checkout.')
  }
  if (!preferences.has(preference as DeliveryPreference | '')) {
    throw new Error('Choose a delivery preference before checkout.')
  }
  if (miles < 0 || miles > 3000) throw new Error('The delivery distance cannot be priced.')
  if (weightPounds <= 0 || weightPounds > 20000) throw new Error('Enter a package weight before checkout.')
  if (!pickupAddress || !destinationAddress) throw new Error('Choose a pickup and destination before checkout.')

  return {
    pickupAddress,
    destinationAddress,
    quote: medianDeliveryQuote({
      miles,
      category: category as PackageCategory,
      weightPounds,
      lengthInches: numberValue(body.lengthInches),
      widthInches: numberValue(body.widthInches),
      heightInches: numberValue(body.heightInches),
      preference: preference as DeliveryPreference | '',
      specialHandling: typeof body.specialHandling === 'string' ? body.specialHandling : '',
    }),
  }
}

function siteOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (origin) return origin
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return 'http://localhost:5173'
}

function randomLetters(length: number) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('')
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as CheckoutBody
    const { quote, pickupAddress, destinationAddress } = quoteFromBody(body)
    const stripe = stripeClient()
    const origin = siteOrigin(request)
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
      return_url: `${origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        pickup_address: pickupAddress.slice(0, 500),
        destination_address: destinationAddress.slice(0, 500),
      },
    })

    if (!session.client_secret) {
      throw new Error('Stripe did not return a checkout session.')
    }

    return Response.json({ clientSecret: session.client_secret, totalCents: quote.totalCents })
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Checkout could not be started.'
    const status = message.includes('not configured') ? 503 : 400
    return Response.json({ error: message }, { status })
  }
}

export async function GET(request: Request) {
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
    const message = cause instanceof Error ? cause.message : 'Checkout status is unavailable.'
    const status = message.includes('not configured') ? 503 : 400
    return Response.json({ error: message }, { status })
  }
}

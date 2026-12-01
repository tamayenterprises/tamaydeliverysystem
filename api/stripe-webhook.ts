import Stripe from 'stripe'

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  const signature = request.headers.get('stripe-signature')
  if (!secret || !key || !signature) {
    return Response.json({ error: 'Stripe webhook is not configured.' }, { status: 503 })
  }

  const stripe = new Stripe(key)
  const payload = await request.text()
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret)
  } catch {
    return Response.json({ error: 'Invalid Stripe signature.' }, { status: 400 })
  }

  const paid = (
    event.type === 'checkout.session.completed'
    || event.type === 'checkout.session.async_payment_succeeded'
  ) && event.data.object.payment_status === 'paid'

  return Response.json({ received: true, paid })
}

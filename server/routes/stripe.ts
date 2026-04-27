
import { Router, raw, json } from 'express';
import Stripe from 'stripe';
import { authenticateToken, type AuthenticatedRequest } from '../middleware';
import { storage } from '../storage';

const router = Router();

// JSON parser for API routes (not webhooks)
router.use('/create-checkout-session', json());

// Guard Stripe initialization - only create if API key is available
let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  try {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2025-08-27.basil',
    });
    console.log('Stripe initialized successfully');
  } catch (error) {
    console.warn('Failed to initialize Stripe:', error);
  }
} else {
  console.warn('Stripe API key not found - Stripe features will be disabled in development');
}

router.post('/create-checkout-session', authenticateToken, async (req: AuthenticatedRequest, res) => {
  if (!stripe) {
    return res.status(503).json({ 
      message: 'Stripe not configured - payment processing unavailable in development mode'
    });
  }

  const { priceId } = req.body;
  const userId = req.user.id;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${process.env.CLIENT_URL || 'https://orthomate-web-591592539521.us-central1.run.app'}/subscription-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL || 'https://orthomate-web-591592539521.us-central1.run.app'}/subscription-canceled`,
      client_reference_id: userId.toString(),
    });

    res.json({ sessionId: session.id });
  } catch (error) {
    console.error('Error creating checkout session:', error);
    res.status(500).json({ message: 'Failed to create checkout session' });
  }
});

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET!;

router.post('/webhook', raw({type: 'application/json'}), async (request, response) => {
  if (!stripe) {
    return response.status(503).json({ 
      message: 'Stripe not configured - webhook processing unavailable'
    });
  }

  let event = request.body;

  if (endpointSecret) {
    const signature = request.headers['stripe-signature'];
    try {
      event = stripe.webhooks.constructEvent(
        request.body,
        signature!,
        endpointSecret
      );
    } catch (err) {
      console.log(`⚠️  Webhook signature verification failed.`, (err as Error).message);
      return response.sendStatus(400);
    }
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.client_reference_id!;
      const stripeCustomerId = session.customer as string;
      const subscriptionId = session.subscription as string;

      console.log('🎉 Stripe checkout completed:', {
        userId,
        stripeCustomerId,
        subscriptionId,
        status: 'updating user to pro'
      });

      try {
        await (storage as any).updateUser(userId, {
          stripeCustomerId,
          subscriptionId,
          subscriptionStatus: 'pro',
        });
        console.log('✅ User subscription updated successfully for userId:', userId);
      } catch (error) {
        console.error('❌ Failed to update user subscription:', error);
        console.error('❌ Returning 500 to trigger Stripe webhook retry');
        return response.status(500).json({ 
          error: 'Failed to update user subscription', 
          userId,
          willRetry: true 
        });
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const stripeCustomerId = subscription.customer as string;

      console.log('⚠️ Stripe subscription deleted for customer:', stripeCustomerId);

      const user = await storage.getUserByStripeCustomerId(stripeCustomerId);
      if (user) {
        try {
          await (storage as any).updateUser(user.id, {
            subscriptionStatus: 'free',
          });
          console.log('✅ User subscription cancelled for userId:', user.id);
        } catch (error) {
          console.error('❌ Failed to cancel user subscription:', error);
          console.error('🔄 Webhook will be retried by Stripe automatically');
        }
      } else {
        console.log('⚠️ No user found for cancelled subscription:', stripeCustomerId);
      }
      break;
    }
    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  response.send();
});

// Get subscription details
router.get('/subscription', authenticateToken, async (req: AuthenticatedRequest, res) => {
  if (!stripe) {
    return res.status(503).json({ 
      message: 'Stripe not configured'
    });
  }

  try {
    const user = await storage.getUser(req.user.id);
    if (!user || !user.subscriptionId) {
      return res.status(404).json({ message: 'No active subscription found' });
    }

    const subscription = await stripe.subscriptions.retrieve(user.subscriptionId);
    
    res.json({
      subscription: {
        id: subscription.id,
        status: subscription.status,
        currentPeriodStart: (subscription as any).current_period_start,
        currentPeriodEnd: (subscription as any).current_period_end,
        cancelAtPeriodEnd: (subscription as any).cancel_at_period_end,
        priceId: (subscription as any).items.data[0]?.price.id,
        amount: (subscription as any).items.data[0]?.price.unit_amount,
        currency: (subscription as any).items.data[0]?.price.currency,
      }
    });
  } catch (error) {
    console.error('Error getting subscription:', error);
    res.status(500).json({ message: 'Failed to get subscription details' });
  }
});

// Cancel subscription
router.post('/cancel-subscription', authenticateToken, async (req: AuthenticatedRequest, res) => {
  if (!stripe) {
    return res.status(503).json({ 
      message: 'Stripe not configured'
    });
  }

  try {
    const user = await storage.getUser(req.user.id);
    if (!user || !user.subscriptionId) {
      return res.status(404).json({ message: 'No active subscription found' });
    }

    // Cancel subscription at period end to avoid immediate cancellation
    const subscription = await stripe.subscriptions.update(user.subscriptionId, {
      cancel_at_period_end: true,
    });

    res.json({
      message: 'Subscription will be cancelled at the end of the current billing period',
      subscription: {
        id: subscription.id,
        status: subscription.status,
        cancelAtPeriodEnd: (subscription as any).cancel_at_period_end,
        currentPeriodEnd: (subscription as any).current_period_end,
      }
    });
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ message: 'Failed to cancel subscription' });
  }
});

// Reactivate subscription (undo cancellation)
router.post('/reactivate-subscription', authenticateToken, async (req: AuthenticatedRequest, res) => {
  if (!stripe) {
    return res.status(503).json({ 
      message: 'Stripe not configured'
    });
  }

  try {
    const user = await storage.getUser(req.user.id);
    if (!user || !user.subscriptionId) {
      return res.status(404).json({ message: 'No active subscription found' });
    }

    // Remove the cancellation
    const subscription = await stripe.subscriptions.update(user.subscriptionId, {
      cancel_at_period_end: false,
    });

    res.json({
      message: 'Subscription reactivated successfully',
      subscription: {
        id: subscription.id,
        status: subscription.status,
        cancelAtPeriodEnd: (subscription as any).cancel_at_period_end,
        currentPeriodEnd: (subscription as any).current_period_end,
      }
    });
  } catch (error) {
    console.error('Error reactivating subscription:', error);
    res.status(500).json({ message: 'Failed to reactivate subscription' });
  }
});

export default router;
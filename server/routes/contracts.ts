import { Router } from 'express';
import { z } from 'zod';
import { storage } from '../storage';
import { insertContractAcceptanceSchema, insertContractTemplateSchema } from '@shared/schema';
import { auditLogger } from '../security/audit-logger';
import { authenticateToken, type AuthenticatedRequest } from '../middleware';

const router = Router();

// Public: Get contract templates for signup (no authentication required)
router.get('/public/templates', async (req, res) => {
  try {
    // Return active contracts for display during signup
    const contracts = await Promise.all([
      storage.getActiveContractByType('terms_of_service'),
      storage.getActiveContractByType('business_associate_agreement'),
      storage.getActiveContractByType('pilot_agreement'),
    ]);
    
    res.json(contracts.filter(Boolean));
  } catch (error) {
    console.error('Error getting public contract templates:', error);
    res.status(500).json({ error: 'Failed to get contract templates' });
  }
});

// Get required contracts for a user
router.get('/required/:userId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    
    // Security check: users can only access their own contract requirements
    if (userId !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const requiredContracts = await storage.getRequiredContractsForUser(userId);
    res.json(requiredContracts);
  } catch (error) {
    console.error('Error getting required contracts:', error);
    res.status(500).json({ error: 'Failed to get required contracts' });
  }
});

// Get active contract by type
router.get('/active/:type', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { type } = req.params;
    
    if (!['terms_of_service', 'business_associate_agreement', 'pilot_agreement'].includes(type)) {
      return res.status(400).json({ error: 'Invalid contract type' });
    }

    const contract = await storage.getActiveContractByType(type);
    
    if (!contract) {
      return res.status(404).json({ error: 'Contract not found' });
    }

    res.json(contract);
  } catch (error) {
    console.error('Error getting active contract:', error);
    res.status(500).json({ error: 'Failed to get contract' });
  }
});

// Public: Record contract acceptance during signup (no authentication required)
router.post('/accept/signup', async (req, res) => {
  try {
    // Validate client data without acceptedAt (server will set it)
    const signupAcceptanceSchema = insertContractAcceptanceSchema.omit({ acceptedAt: true });
    
    const validatedDataWithoutDate = signupAcceptanceSchema.parse(req.body);
    const validatedData = {
      ...validatedDataWithoutDate,
      acceptedAt: new Date() // Server always sets the timestamp
    };
    
    // Validate that the user exists and is in pending_contracts status
    const user = await storage.getUser(validatedData.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (user.subscriptionStatus !== 'pending_contracts') {
      return res.status(400).json({ error: 'User is not in pending contract status' });
    }
    
    // Add IP address from request (server controls acceptedAt timestamp)
    const acceptanceData = {
      ...validatedData,
      ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
      acceptedAt: new Date(), // Ensure server timestamp
    };

    const acceptance = await storage.recordContractAcceptance(acceptanceData);
    
    // Log the acceptance for audit trail
    await auditLogger.logAuth({
      action: 'CONTRACT_ACCEPTED',
      userId: acceptance.userId,
      ipAddress: acceptanceData.ipAddress,
      userAgent: req.headers['user-agent'],
      details: {
        contractType: acceptance.contractType,
        contractVersion: acceptance.contractVersion,
        contractTemplateId: acceptance.contractTemplateId,
        during: 'signup',
      },
    });

    res.status(201).json(acceptance);
  } catch (error: any) {
    console.error('Error recording signup contract acceptance:', error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        error: 'Invalid contract acceptance data',
        details: error.errors 
      });
    }
    
    res.status(500).json({ error: 'Failed to record contract acceptance' });
  }
});

// Record contract acceptance
router.post('/accept', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const validatedData = insertContractAcceptanceSchema.parse(req.body);
    
    // Security check: users can only accept contracts for themselves
    if (validatedData.userId !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Add IP address from request
    const acceptanceData = {
      ...validatedData,
      ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
      acceptedAt: new Date(),
    };

    const acceptance = await storage.recordContractAcceptance(acceptanceData);
    
    // Log the acceptance for audit trail
    await auditLogger.logAuth({
      action: 'CONTRACT_ACCEPTED',
      userId: acceptance.userId,
      ipAddress: acceptanceData.ipAddress,
      userAgent: req.headers['user-agent'],
      details: {
        contractType: acceptance.contractType,
        contractVersion: acceptance.contractVersion,
        contractTemplateId: acceptance.contractTemplateId,
      },
    });

    res.status(201).json(acceptance);
  } catch (error: any) {
    console.error('Error recording contract acceptance:', error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        error: 'Invalid contract acceptance data',
        details: error.errors 
      });
    }
    
    res.status(500).json({ error: 'Failed to record contract acceptance' });
  }
});

// Get user's contract acceptances
router.get('/acceptances/:userId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { userId } = req.params;
    
    // Security check: users can only access their own contract acceptances
    if (userId !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const acceptances = await storage.getUserContractAcceptances(userId);
    res.json(acceptances);
  } catch (error) {
    console.error('Error getting contract acceptances:', error);
    res.status(500).json({ error: 'Failed to get contract acceptances' });
  }
});

// Check if user has accepted a specific contract
router.get('/check/:userId/:contractType', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { userId, contractType } = req.params;
    const { version } = req.query;
    
    // Security check: users can only check their own contract acceptances
    if (userId !== req.user.id.toString()) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!['terms_of_service', 'business_associate_agreement', 'pilot_agreement'].includes(contractType)) {
      return res.status(400).json({ error: 'Invalid contract type' });
    }

    const hasAccepted = await storage.hasUserAcceptedContract(
      userId, 
      contractType, 
      version as string
    );
    
    res.json({ hasAccepted });
  } catch (error) {
    console.error('Error checking contract acceptance:', error);
    res.status(500).json({ error: 'Failed to check contract acceptance' });
  }
});

// Admin: Create new contract template
router.post('/templates', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    // Security check: Only super admins can create contract templates
    if (!req.user.email || !req.user.email.includes('@orthopal.care')) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const validatedData = insertContractTemplateSchema.parse(req.body);
    
    const template = await storage.createContractTemplate({
      ...validatedData,
      effectiveDate: new Date(validatedData.effectiveDate),
    });

    res.status(201).json(template);
  } catch (error: any) {
    console.error('Error creating contract template:', error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        error: 'Invalid contract template data',
        details: error.errors 
      });
    }
    
    res.status(500).json({ error: 'Failed to create contract template' });
  }
});

// Admin: Get all contract templates
router.get('/templates', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    // Security check: Only authenticated users can view templates
    // (This is used by regular users to view contracts for acceptance)
    
    // Return active contracts for display
    const contracts = await Promise.all([
      storage.getActiveContractByType('terms_of_service'),
      storage.getActiveContractByType('business_associate_agreement'),
      storage.getActiveContractByType('pilot_agreement'),
    ]);
    
    res.json(contracts.filter(Boolean));
  } catch (error) {
    console.error('Error getting contract templates:', error);
    res.status(500).json({ error: 'Failed to get contract templates' });
  }
});

// Admin: Update contract template
router.put('/templates/:id', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    // Security check: Only super admins can update contract templates
    if (!req.user.email || !req.user.email.includes('@orthopal.care')) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const { id } = req.params;
    const updateData = req.body;
    
    const updatedTemplate = await storage.updateContractTemplate(id, updateData);
    
    if (!updatedTemplate) {
      return res.status(404).json({ error: 'Contract template not found' });
    }

    res.json(updatedTemplate);
  } catch (error) {
    console.error('Error updating contract template:', error);
    res.status(500).json({ error: 'Failed to update contract template' });
  }
});

export { router as contractsRouter };
export interface VoiceCommand {
  command: string;
  aliases: string[];
  category: 'navigation' | 'documentation' | 'patient' | 'clinical' | 'workflow' | 'automation';
  description: string;
  parameters?: string[];
  examples: string[];
  action: string;
}

export interface VoiceAutomation {
  id: string;
  name: string;
  trigger: string;
  conditions: Array<{
    field: string;
    operator: 'equals' | 'contains' | 'greater_than' | 'less_than';
    value: any;
  }>;
  actions: Array<{
    type: 'create_appointment' | 'send_message' | 'update_record' | 'generate_document' | 'order_test';
    parameters: Record<string, any>;
  }>;
  isActive: boolean;
}

export class AdvancedVoiceCommandsService {
  private voiceCommands: VoiceCommand[] = [
    // Navigation Commands
    {
      command: "navigate to patients",
      aliases: ["go to patients", "show patients", "open patient list"],
      category: "navigation",
      description: "Navigate to the patients page",
      examples: ["Navigate to patients", "Go to patients"],
      action: "NAVIGATE_PATIENTS"
    },
    {
      command: "navigate to templates",
      aliases: ["go to templates", "show templates", "open templates"],
      category: "navigation", 
      description: "Navigate to the templates page",
      examples: ["Navigate to templates", "Show templates"],
      action: "NAVIGATE_TEMPLATES"
    },
    {
      command: "navigate to dashboard",
      aliases: ["go to dashboard", "show dashboard", "go home"],
      category: "navigation",
      description: "Navigate to the main dashboard",
      examples: ["Navigate to dashboard", "Go home"],
      action: "NAVIGATE_DASHBOARD"
    },

    // Patient Management Commands
    {
      command: "create new patient",
      aliases: ["add patient", "new patient", "register patient"],
      category: "patient",
      description: "Create a new patient record",
      parameters: ["name", "mrn", "date_of_birth"],
      examples: ["Create new patient John Smith", "Add patient with MRN 12345"],
      action: "CREATE_PATIENT"
    },
    {
      command: "select patient",
      aliases: ["choose patient", "switch to patient", "open patient"],
      category: "patient",
      description: "Select an existing patient",
      parameters: ["patient_identifier"],
      examples: ["Select patient John Smith", "Choose patient MRN 12345"],
      action: "SELECT_PATIENT"
    },
    {
      command: "show patient history",
      aliases: ["patient history", "medical history", "show history"],
      category: "patient",
      description: "Display patient's medical history",
      examples: ["Show patient history", "Display medical history"],
      action: "SHOW_PATIENT_HISTORY"
    },

    // Documentation Commands
    {
      command: "start recording",
      aliases: ["begin recording", "start transcription", "record now"],
      category: "documentation",
      description: "Start audio recording and transcription",
      examples: ["Start recording", "Begin transcription"],
      action: "START_RECORDING"
    },
    {
      command: "stop recording",
      aliases: ["end recording", "stop transcription", "finish recording"],
      category: "documentation",
      description: "Stop audio recording",
      examples: ["Stop recording", "End transcription"],
      action: "STOP_RECORDING"
    },
    {
      command: "save note",
      aliases: ["save transcription", "save medical note", "finalize note"],
      category: "documentation",
      description: "Save the current medical note",
      examples: ["Save note", "Save medical note"],
      action: "SAVE_NOTE"
    },
    {
      command: "generate structured note",
      aliases: ["create structured note", "format note", "structure transcription"],
      category: "documentation",
      description: "Generate a structured medical note from transcription",
      examples: ["Generate structured note", "Create formatted note"],
      action: "GENERATE_STRUCTURED_NOTE"
    },
    {
      command: "add chief complaint",
      aliases: ["set chief complaint", "record chief complaint"],
      category: "documentation",
      description: "Add or update the chief complaint",
      parameters: ["complaint_text"],
      examples: ["Add chief complaint knee pain", "Set chief complaint shoulder injury"],
      action: "ADD_CHIEF_COMPLAINT"
    },
    {
      command: "add assessment",
      aliases: ["record assessment", "add diagnosis"],
      category: "documentation",
      description: "Add clinical assessment or diagnosis",
      parameters: ["assessment_text"],
      examples: ["Add assessment arthritis", "Record diagnosis meniscal tear"],
      action: "ADD_ASSESSMENT"
    },
    {
      command: "add plan",
      aliases: ["record plan", "add treatment plan"],
      category: "documentation",
      description: "Add treatment plan",
      parameters: ["plan_text"],
      examples: ["Add plan physical therapy", "Record plan surgery consult"],
      action: "ADD_PLAN"
    },

    // Clinical Commands
    {
      command: "generate clinical insights",
      aliases: ["analyze transcript", "get clinical suggestions", "show insights"],
      category: "clinical",
      description: "Generate AI-powered clinical insights",
      examples: ["Generate clinical insights", "Analyze transcript"],
      action: "GENERATE_INSIGHTS"
    },
    {
      command: "assess patient risk",
      aliases: ["risk assessment", "evaluate risk", "check risk factors"],
      category: "clinical",
      description: "Perform patient risk assessment",
      examples: ["Assess patient risk", "Evaluate risk factors"],
      action: "ASSESS_RISK"
    },
    {
      command: "analyze communication",
      aliases: ["communication analysis", "evaluate conversation"],
      category: "clinical",
      description: "Analyze doctor-patient communication quality",
      examples: ["Analyze communication", "Evaluate conversation"],
      action: "ANALYZE_COMMUNICATION"
    },
    {
      command: "optimize billing",
      aliases: ["billing optimization", "check billing", "review codes"],
      category: "clinical",
      description: "Optimize billing codes and documentation",
      examples: ["Optimize billing", "Review billing codes"],
      action: "OPTIMIZE_BILLING"
    },
    {
      command: "order imaging",
      aliases: ["request imaging", "schedule imaging", "order xray"],
      category: "clinical",
      description: "Order imaging studies",
      parameters: ["imaging_type", "body_part"],
      examples: ["Order MRI knee", "Request X-ray shoulder"],
      action: "ORDER_IMAGING"
    },
    {
      command: "prescribe medication",
      aliases: ["add medication", "prescribe drug"],
      category: "clinical",
      description: "Add medication prescription",
      parameters: ["medication_name", "dosage", "frequency"],
      examples: ["Prescribe ibuprofen 600mg twice daily", "Add medication naproxen"],
      action: "PRESCRIBE_MEDICATION"
    },

    // Workflow Commands
    {
      command: "schedule follow up",
      aliases: ["book follow up", "schedule appointment"],
      category: "workflow",
      description: "Schedule follow-up appointment",
      parameters: ["timeframe", "appointment_type"],
      examples: ["Schedule follow up in 2 weeks", "Book appointment next month"],
      action: "SCHEDULE_FOLLOWUP"
    },
    {
      command: "generate rfa",
      aliases: ["create authorization", "request authorization"],
      category: "workflow",
      description: "Generate Request for Authorization",
      examples: ["Generate RFA", "Create authorization request"],
      action: "GENERATE_RFA"
    },
    {
      command: "export to ehr",
      aliases: ["send to ehr", "export note", "upload to system"],
      category: "workflow",
      description: "Export note to EHR system",
      examples: ["Export to EHR", "Send to electronic health record"],
      action: "EXPORT_EHR"
    },
    {
      command: "create automation",
      aliases: ["set up automation", "automate workflow"],
      category: "automation",
      description: "Create custom workflow automation",
      parameters: ["trigger", "action"],
      examples: ["Create automation for knee procedures", "Set up auto-scheduling"],
      action: "CREATE_AUTOMATION"
    },

    // Advanced Clinical Commands
    {
      command: "check drug interactions",
      aliases: ["verify interactions", "medication check"],
      category: "clinical",
      description: "Check for drug interactions",
      parameters: ["medications"],
      examples: ["Check drug interactions", "Verify medication safety"],
      action: "CHECK_INTERACTIONS"
    },
    {
      command: "generate soap note",
      aliases: ["create soap", "format soap note"],
      category: "documentation",
      description: "Generate SOAP format note",
      examples: ["Generate SOAP note", "Create SOAP format"],
      action: "GENERATE_SOAP"
    },
    {
      command: "voice search patient",
      aliases: ["find patient by voice", "search patient"],
      category: "patient",
      description: "Search for patient using voice",
      parameters: ["search_term"],
      examples: ["Voice search patient Smith", "Find patient by name"],
      action: "VOICE_SEARCH_PATIENT"
    }
  ];

  private automations: VoiceAutomation[] = [];

  async processVoiceCommand(
    spokenText: string,
    context: {
      currentPatient?: any;
      currentSession?: any;
      isRecording?: boolean;
      transcriptionContent?: string;
    }
  ): Promise<{
    recognized: boolean;
    command?: VoiceCommand;
    action: string;
    parameters?: Record<string, any>;
    confidence: number;
    response: string;
  }> {
    const cleanText = spokenText.toLowerCase().trim();
    
    // Find matching command
    const matchedCommand = this.findMatchingCommand(cleanText);
    
    if (!matchedCommand) {
      return {
        recognized: false,
        action: "UNKNOWN",
        confidence: 0,
        response: "Command not recognized. Try saying 'help' for available commands."
      };
    }

    // Extract parameters if command expects them
    const parameters = this.extractParameters(cleanText, matchedCommand);
    
    // Generate appropriate response
    const response = this.generateResponse(matchedCommand, parameters, context);
    
    return {
      recognized: true,
      command: matchedCommand,
      action: matchedCommand.action,
      parameters,
      confidence: this.calculateConfidence(cleanText, matchedCommand),
      response
    };
  }

  private findMatchingCommand(text: string): VoiceCommand | null {
    // Exact match on primary command
    let match = this.voiceCommands.find(cmd => 
      text.includes(cmd.command.toLowerCase())
    );
    
    if (match) return match;
    
    // Check aliases
    match = this.voiceCommands.find(cmd =>
      cmd.aliases.some(alias => text.includes(alias.toLowerCase()))
    );
    
    if (match) return match;
    
    // Fuzzy matching for partial commands
    match = this.voiceCommands.find(cmd => {
      const commandWords = cmd.command.toLowerCase().split(' ');
      const textWords = text.split(' ');
      
      return commandWords.every(word => 
        textWords.some(textWord => textWord.includes(word) || word.includes(textWord))
      );
    });
    
    return match || null;
  }

  private extractParameters(text: string, command: VoiceCommand): Record<string, any> {
    const parameters: Record<string, any> = {};
    
    if (!command.parameters) return parameters;
    
    // Extract common parameter patterns
    if (command.parameters.includes('name')) {
      const nameMatch = text.match(/(?:patient|name)\s+([a-zA-Z\s]+?)(?:\s|$)/i);
      if (nameMatch) parameters.name = nameMatch[1].trim();
    }
    
    if (command.parameters.includes('mrn')) {
      const mrnMatch = text.match(/(?:mrn|number)\s+(\w+)/i);
      if (mrnMatch) parameters.mrn = mrnMatch[1];
    }
    
    if (command.parameters.includes('medication_name')) {
      const medMatch = text.match(/(?:prescribe|medication|drug)\s+([a-zA-Z]+)/i);
      if (medMatch) parameters.medication_name = medMatch[1];
    }
    
    if (command.parameters.includes('dosage')) {
      const dosageMatch = text.match(/(\d+\s*(?:mg|gram|ml))/i);
      if (dosageMatch) parameters.dosage = dosageMatch[1];
    }
    
    if (command.parameters.includes('timeframe')) {
      const timeMatch = text.match(/(?:in|after)\s+(\d+\s+(?:days?|weeks?|months?))/i);
      if (timeMatch) parameters.timeframe = timeMatch[1];
    }
    
    return parameters;
  }

  private generateResponse(
    command: VoiceCommand, 
    parameters: Record<string, any>, 
    context: any
  ): string {
    const responses: Record<string, string> = {
      "NAVIGATE_PATIENTS": "Navigating to patients page",
      "NAVIGATE_TEMPLATES": "Opening templates",
      "NAVIGATE_DASHBOARD": "Returning to dashboard",
      "START_RECORDING": context.isRecording ? "Recording is already active" : "Starting recording session",
      "STOP_RECORDING": !context.isRecording ? "No active recording to stop" : "Stopping recording",
      "SAVE_NOTE": context.transcriptionContent ? "Saving medical note" : "No content to save",
      "CREATE_PATIENT": parameters.name ? `Creating patient record for ${parameters.name}` : "Creating new patient record",
      "SELECT_PATIENT": parameters.name ? `Selecting patient ${parameters.name}` : "Please specify patient name or MRN",
      "GENERATE_INSIGHTS": "Generating clinical insights from transcript",
      "ASSESS_RISK": "Performing patient risk assessment",
      "GENERATE_STRUCTURED_NOTE": "Creating structured medical note",
      "ORDER_IMAGING": parameters.imaging_type ? `Ordering ${parameters.imaging_type}` : "Please specify imaging type",
      "PRESCRIBE_MEDICATION": parameters.medication_name ? `Prescribing ${parameters.medication_name}` : "Please specify medication",
      "SCHEDULE_FOLLOWUP": parameters.timeframe ? `Scheduling follow-up ${parameters.timeframe}` : "Scheduling follow-up appointment",
      "EXPORT_EHR": "Exporting note to EHR system",
      "GENERATE_RFA": "Generating Request for Authorization"
    };
    
    return responses[command.action] || `Executing ${command.command}`;
  }

  private calculateConfidence(text: string, command: VoiceCommand): number {
    const textWords = text.toLowerCase().split(' ');
    const commandWords = command.command.toLowerCase().split(' ');
    
    let matchCount = 0;
    commandWords.forEach(word => {
      if (textWords.some(textWord => textWord === word)) {
        matchCount++;
      }
    });
    
    return Math.min(1.0, matchCount / commandWords.length);
  }

  getAvailableCommands(category?: string): VoiceCommand[] {
    if (category) {
      return this.voiceCommands.filter(cmd => cmd.category === category);
    }
    return this.voiceCommands;
  }

  getCommandsByCategory(): Record<string, VoiceCommand[]> {
    const categories: Record<string, VoiceCommand[]> = {};
    
    this.voiceCommands.forEach(command => {
      if (!categories[command.category]) {
        categories[command.category] = [];
      }
      categories[command.category].push(command);
    });
    
    return categories;
  }

  async createAutomation(automation: Omit<VoiceAutomation, 'id'>): Promise<VoiceAutomation> {
    const newAutomation: VoiceAutomation = {
      ...automation,
      id: `automation-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    };
    
    this.automations.push(newAutomation);
    return newAutomation;
  }

  async executeAutomations(context: any): Promise<void> {
    const activeAutomations = this.automations.filter(a => a.isActive);
    
    for (const automation of activeAutomations) {
      const shouldExecute = automation.conditions.every(condition => {
        const contextValue = context[condition.field];
        
        switch (condition.operator) {
          case 'equals':
            return contextValue === condition.value;
          case 'contains':
            return String(contextValue).toLowerCase().includes(String(condition.value).toLowerCase());
          case 'greater_than':
            return Number(contextValue) > Number(condition.value);
          case 'less_than':
            return Number(contextValue) < Number(condition.value);
          default:
            return false;
        }
      });
      
      if (shouldExecute) {
        await this.executeAutomationActions(automation.actions, context);
      }
    }
  }

  private async executeAutomationActions(actions: VoiceAutomation['actions'], context: any): Promise<void> {
    for (const action of actions) {
      switch (action.type) {
        case 'create_appointment':
          console.log('Auto-creating appointment:', action.parameters);
          break;
        case 'send_message':
          console.log('Auto-sending message:', action.parameters);
          break;
        case 'update_record':
          console.log('Auto-updating record:', action.parameters);
          break;
        case 'generate_document':
          console.log('Auto-generating document:', action.parameters);
          break;
        case 'order_test':
          console.log('Auto-ordering test:', action.parameters);
          break;
      }
    }
  }

  getHelpText(): string {
    const categories = this.getCommandsByCategory();
    let helpText = "Available Voice Commands:\n\n";
    
    Object.entries(categories).forEach(([category, commands]) => {
      helpText += `${category.toUpperCase()}:\n`;
      commands.forEach(command => {
        helpText += `• "${command.command}" - ${command.description}\n`;
        if (command.examples.length > 0) {
          helpText += `  Examples: ${command.examples.join(', ')}\n`;
        }
      });
      helpText += "\n";
    });
    
    return helpText;
  }
}

export const advancedVoiceCommandsService = new AdvancedVoiceCommandsService();
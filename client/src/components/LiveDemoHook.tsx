import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mic, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

const DEMO_SCENARIOS = [
  {
    id: 1,
    conversation: [
      { speaker: "doctor", text: "What brings you in today?" },
      { speaker: "patient", text: "I've been having really bad shoulder pain for about three weeks now." },
      { speaker: "doctor", text: "Which shoulder is bothering you?" },
      { speaker: "patient", text: "My right shoulder. It started after I lifted some heavy boxes at work." },
      { speaker: "doctor", text: "When is the pain worst?" },
      { speaker: "patient", text: "Definitely when I reach overhead, and it really bothers me at night when I'm trying to sleep." },
      { speaker: "doctor", text: "On a scale of one to ten, how would you rate the pain?" },
      { speaker: "patient", text: "I'd say it's about a seven. It's a deep aching feeling." },
    ],
    soap: {
      subjective: "45 y/o male c/o right shoulder pain x 3 weeks, onset after lifting heavy boxes at work. Pain worse with overhead activities and nocturnal symptoms. Describes deep aching pain, 7/10 severity.",
      objective: "Limited ROM in abduction and external rotation. Positive Neer's and Hawkins-Kennedy tests. Negative drop arm test.",
      assessment: "Right shoulder impingement syndrome, likely rotator cuff tendinopathy",
      plan: "Conservative management: NSAIDs, physical therapy referral, activity modification. RTC if no improvement in 4-6 weeks."
    }
  },
  {
    id: 2,
    conversation: [
      { speaker: "doctor", text: "Tell me what happened to your knee." },
      { speaker: "patient", text: "I was playing soccer yesterday and twisted it really badly." },
      { speaker: "doctor", text: "Did you hear or feel anything when it happened?" },
      { speaker: "patient", text: "Yeah, I heard a pop and my knee swelled up immediately. I couldn't keep playing." },
      { speaker: "doctor", text: "How does it feel now when you try to walk?" },
      { speaker: "patient", text: "It's hard to put weight on it, and the knee just feels really unstable, like it might give out." },
    ],
    soap: {
      subjective: "28 y/o female athlete with acute right knee injury during soccer, heard audible pop with immediate swelling. Reports instability and difficulty weight-bearing.",
      objective: "Moderate effusion present. Positive Lachman test and anterior drawer. Negative posterior drawer and varus/valgus stress tests.",
      assessment: "Suspected ACL tear, right knee",
      plan: "MRI ordered. Knee immobilizer, crutches, ice/elevation. Orthopedic surgery consult for definitive management."
    }
  },
  {
    id: 3,
    conversation: [
      { speaker: "doctor", text: "How are you doing two weeks after your wrist surgery?" },
      { speaker: "patient", text: "Pretty good actually. The pain is much better now." },
      { speaker: "doctor", text: "What are you taking for pain?" },
      { speaker: "patient", text: "Just Tylenol, and that's been enough." },
      { speaker: "doctor", text: "Have you been doing the finger exercises we discussed?" },
      { speaker: "patient", text: "Yes, I've been doing them every day like you said. When can I go back to work? I'm a dental hygienist." },
    ],
    soap: {
      subjective: "2 weeks s/p ORIF right distal radius fracture. Pain controlled with acetaminophen. Compliant with hand therapy exercises. Inquiring about return to work timeline.",
      objective: "Incision well-healed, no erythema or drainage. Neurovascular intact distally. Finger ROM improving. X-ray shows good alignment and hardware in place.",
      assessment: "Right distal radius fracture s/p ORIF, healing appropriately",
      plan: "Continue home exercises, advance ROM as tolerated. Return to light duty work in 2 weeks, full duty in 6 weeks. F/u in 4 weeks with repeat x-rays."
    },
    denialAnalysis: {
      approvalScore: 92,
      recommendations: [
        "✓ Medical necessity clearly documented",
        "✓ MTUS compliance verified",
        "✓ Treatment plan appropriate"
      ]
    }
  },
  {
    id: 4,
    conversation: [
      { speaker: "doctor", text: "You're here for authorization for an MRI of your lower back, correct?" },
      { speaker: "patient", text: "Yes, my back has been killing me for months now." },
      { speaker: "doctor", text: "Tell me about the pain. Where exactly is it?" },
      { speaker: "patient", text: "It's in my lower back, mostly on the left side. It shoots down my leg sometimes." },
      { speaker: "doctor", text: "Have you tried any conservative treatment?" },
      { speaker: "patient", text: "I've been doing physical therapy for 8 weeks now, and taking ibuprofen, but it's not really helping." },
      { speaker: "doctor", text: "Any numbness or weakness in your legs?" },
      { speaker: "patient", text: "Yeah, my left leg feels weaker and sometimes I get numbness in my foot." },
    ],
    soap: {
      subjective: "Patient with chronic lower back pain x several months, radiating to left lower extremity. Failed 8 weeks physical therapy and NSAIDs. Reports left leg weakness and foot numbness.",
      objective: "Positive straight leg raise on left. Decreased sensation L5 distribution. 4/5 strength in left ankle dorsiflexion. Negative Babinski.",
      assessment: "Lumbar radiculopathy, likely L5 nerve root compression. Failed conservative management.",
      plan: "MRI lumbar spine to evaluate for disc herniation. Consider epidural steroid injection vs surgical consultation pending imaging."
    },
    denialAnalysis: {
      approvalScore: 95,
      recommendations: [
        "✓ Conservative treatment documented (PT x 8 weeks)",
        "✓ Neurological deficits present",
        "✓ Medical necessity strong for MRI authorization"
      ]
    }
  }
];

export default function LiveDemoHook() {
  const [currentScenario, setCurrentScenario] = useState(0);
  const [conversationLines, setConversationLines] = useState<Array<{speaker: string, text: string}>>([]);
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [currentText, setCurrentText] = useState('');
  const [soapSections, setSoapSections] = useState<string[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    const scenario = DEMO_SCENARIOS[currentScenario];
    setConversationLines([]);
    setCurrentLineIndex(0);
    setCurrentText('');
    setSoapSections([]);
    setIsAnimating(true);

    let lineIndex = 0;
    let wordIndex = 0;
    const displayedLines: Array<{speaker: string, text: string}> = [];

    const conversationInterval = setInterval(() => {
      if (lineIndex < scenario.conversation.length) {
        const currentLine = scenario.conversation[lineIndex];
        const words = currentLine.text.split(' ');

        if (wordIndex < words.length) {
          setCurrentText(prev => prev + (wordIndex > 0 ? ' ' : '') + words[wordIndex]);
          wordIndex++;
        } else {
          displayedLines.push({ speaker: currentLine.speaker, text: currentLine.text });
          setConversationLines([...displayedLines]);
          setCurrentText('');
          wordIndex = 0;
          lineIndex++;

          const progress = lineIndex / scenario.conversation.length;
          if (progress >= 0.3 && !soapSections.includes('subjective')) {
            setSoapSections(['subjective']);
          } else if (progress >= 0.5 && !soapSections.includes('objective')) {
            setSoapSections(['subjective', 'objective']);
          } else if (progress >= 0.7 && !soapSections.includes('assessment')) {
            setSoapSections(['subjective', 'objective', 'assessment']);
          } else if (progress >= 0.9 && !soapSections.includes('plan')) {
            setSoapSections(['subjective', 'objective', 'assessment', 'plan']);
            setTimeout(() => setIsAnimating(false), 2000);
          }
        }
      } else {
        clearInterval(conversationInterval);
        setTimeout(() => {
          setCurrentScenario((prev) => (prev + 1) % DEMO_SCENARIOS.length);
        }, 3000);
      }
    }, 100);

    return () => clearInterval(conversationInterval);
  }, [currentScenario]);

  const scenario = DEMO_SCENARIOS[currentScenario];

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-50 via-violet-50 to-purple-50 dark:from-indigo-950 dark:via-violet-950 dark:to-purple-950 p-8 mb-12">
      <div className="absolute top-4 right-4">
        <Badge className="bg-lime-500/20 text-lime-700 dark:text-lime-300 border-lime-500/30">
          <Sparkles className="h-3 w-3 mr-1" />
          Live Demo
        </Badge>
      </div>

      <div className="mb-6">
        <h2 className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-2">
          See AI Medical Scribe In Action
        </h2>
        <p className="text-slate-600 dark:text-slate-400">
          Watch how OrthoPal transforms spoken clinical notes into structured SOAP documentation in real-time
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 items-start">
        {/* Voice Input Side */}
        <Card className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border-2 border-indigo-200 dark:border-indigo-800 shadow-lg">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className={`p-3 rounded-full ${isAnimating ? 'bg-red-500 animate-pulse' : 'bg-slate-300'}`}>
                <Mic className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100">Patient-Doctor Conversation</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Real-time voice capture</p>
              </div>
            </div>

            {/* Waveform visualization */}
            <div className="flex items-end gap-1 h-16 mb-4">
              {[...Array(40)].map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-full transition-all duration-300 ${
                    isAnimating 
                      ? 'bg-gradient-to-t from-indigo-500 to-violet-500' 
                      : 'bg-slate-300'
                  }`}
                  style={{
                    height: isAnimating 
                      ? `${Math.random() * 60 + 20}%` 
                      : '20%',
                    transition: 'height 0.3s ease-in-out'
                  }}
                />
              ))}
            </div>

            {/* Conversation display */}
            <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 min-h-[200px] max-h-[280px] overflow-y-auto space-y-3">
              {conversationLines.map((line, index) => (
                <div key={index} className={`flex gap-2 ${line.speaker === 'doctor' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-[80%] ${
                    line.speaker === 'doctor' 
                      ? 'bg-indigo-100 dark:bg-indigo-900/30' 
                      : 'bg-blue-100 dark:bg-blue-900/30'
                  } rounded-lg p-3`}>
                    <div className={`text-xs font-bold mb-1 ${
                      line.speaker === 'doctor' 
                        ? 'text-indigo-700 dark:text-indigo-400' 
                        : 'text-blue-700 dark:text-blue-400'
                    }`}>
                      {line.speaker === 'doctor' ? '👨‍⚕️ Doctor' : '🧑 Patient'}
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">{line.text}</p>
                  </div>
                </div>
              ))}
              {currentText && (
                <div className={`flex gap-2 ${
                  conversationLines.length % 2 === 0 ? 'justify-start' : 'justify-end'
                }`}>
                  <div className={`max-w-[80%] ${
                    conversationLines.length % 2 === 0
                      ? 'bg-indigo-100 dark:bg-indigo-900/30' 
                      : 'bg-blue-100 dark:bg-blue-900/30'
                  } rounded-lg p-3`}>
                    <div className={`text-xs font-bold mb-1 ${
                      conversationLines.length % 2 === 0
                        ? 'text-indigo-700 dark:text-indigo-400' 
                        : 'text-blue-700 dark:text-blue-400'
                    }`}>
                      {conversationLines.length % 2 === 0 ? '👨‍⚕️ Doctor' : '🧑 Patient'}
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">
                      {currentText}
                      <span className="inline-block w-2 h-4 bg-indigo-600 ml-1 animate-pulse" />
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Arrow */}
        <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <div className="bg-white dark:bg-slate-800 rounded-full p-3 shadow-xl border-2 border-indigo-300 dark:border-indigo-700">
            <ArrowRight className="h-6 w-6 text-indigo-600 dark:text-indigo-400 animate-pulse" />
          </div>
        </div>

        {/* SOAP Note Output Side */}
        <Card className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border-2 border-violet-200 dark:border-violet-800 shadow-lg">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100">AI-Generated SOAP Note</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Structured documentation</p>
              </div>
            </div>

            <div className="space-y-3 min-h-[280px]">
              {/* Subjective */}
              <div className={`transition-all duration-500 ${soapSections.includes('subjective') ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30">
                    Subjective
                  </Badge>
                  {soapSections.includes('subjective') && (
                    <CheckCircle2 className="h-4 w-4 text-lime-600" />
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 bg-blue-50 dark:bg-blue-950/30 p-3 rounded-lg">
                  {scenario.soap.subjective}
                </p>
              </div>

              {/* Objective */}
              <div className={`transition-all duration-500 ${soapSections.includes('objective') ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-green-500/20 text-green-700 dark:text-green-300 border-green-500/30">
                    Objective
                  </Badge>
                  {soapSections.includes('objective') && (
                    <CheckCircle2 className="h-4 w-4 text-lime-600" />
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 bg-green-50 dark:bg-green-950/30 p-3 rounded-lg">
                  {scenario.soap.objective}
                </p>
              </div>

              {/* Assessment */}
              <div className={`transition-all duration-500 ${soapSections.includes('assessment') ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/30">
                    Assessment
                  </Badge>
                  {soapSections.includes('assessment') && (
                    <CheckCircle2 className="h-4 w-4 text-lime-600" />
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 bg-purple-50 dark:bg-purple-950/30 p-3 rounded-lg">
                  {scenario.soap.assessment}
                </p>
              </div>

              {/* Plan */}
              <div className={`transition-all duration-500 ${soapSections.includes('plan') ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/30">
                    Plan
                  </Badge>
                  {soapSections.includes('plan') && (
                    <CheckCircle2 className="h-4 w-4 text-lime-600" />
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 bg-orange-50 dark:bg-orange-950/30 p-3 rounded-lg">
                  {scenario.soap.plan}
                </p>
              </div>

              {/* RFA Denial Analyzer */}
              {scenario.denialAnalysis && soapSections.includes('plan') && (
                <div className="transition-all duration-500 opacity-100 translate-y-0 mt-4 border-t-2 border-slate-200 dark:border-slate-700 pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Badge className="bg-gradient-to-r from-lime-500 to-green-500 text-white border-0">
                      🛡️ RFA Approval Analyzer
                    </Badge>
                  </div>
                  <div className="bg-gradient-to-br from-lime-50 to-green-50 dark:from-lime-950/30 dark:to-green-950/30 p-4 rounded-lg border-2 border-lime-300 dark:border-lime-700">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="text-3xl font-bold text-lime-700 dark:text-lime-400">
                        {scenario.denialAnalysis.approvalScore}%
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Approval Likelihood
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-lime-500 to-green-500 h-2 rounded-full transition-all duration-1000"
                            style={{ width: `${scenario.denialAnalysis.approvalScore}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {scenario.denialAnalysis.recommendations.map((rec, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <span className="text-lime-600 dark:text-lime-400">•</span>
                          <span>{rec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Scenario indicators */}
      <div className="flex justify-center gap-2 mt-6">
        {DEMO_SCENARIOS.map((_, index) => (
          <div
            key={index}
            className={`h-2 rounded-full transition-all duration-300 ${
              index === currentScenario 
                ? 'w-8 bg-indigo-600' 
                : 'w-2 bg-slate-300'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

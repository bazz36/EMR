import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mic, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

const DEMO_SCENARIOS = [
  {
    id: 1,
    spoken: "Patient is a 45-year-old male presenting with right shoulder pain that started three weeks ago after lifting heavy boxes at work. Pain is worse with overhead activities and at night. He describes it as a deep aching sensation, rated 7 out of 10.",
    corrections: [
      { wrong: "rotater", correct: "rotator" },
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
    spoken: "Patient is a 28-year-old female athlete who twisted her right knee during soccer practice yesterday. She reports hearing a pop and immediate swelling. Unable to continue playing. Now has difficulty bearing weight and knee feels unstable.",
    corrections: [
      { wrong: "ligement", correct: "ligament" },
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
    spoken: "Patient returns for follow-up two weeks post-op from right distal radius fracture repair. Reports pain is well controlled with Tylenol. Incision looks clean and dry. She's been doing the finger exercises as instructed and wants to know when she can return to work as a dental hygienist.",
    corrections: [
      { wrong: "radius", correct: "radius" },
    ],
    soap: {
      subjective: "2 weeks s/p ORIF right distal radius fracture. Pain controlled with acetaminophen. Compliant with hand therapy exercises. Inquiring about return to work timeline.",
      objective: "Incision well-healed, no erythema or drainage. Neurovascular intact distally. Finger ROM improving. X-ray shows good alignment and hardware in place.",
      assessment: "Right distal radius fracture s/p ORIF, healing appropriately",
      plan: "Continue home exercises, advance ROM as tolerated. Return to light duty work in 2 weeks, full duty in 6 weeks. F/u in 4 weeks with repeat x-rays."
    }
  }
];

export default function LiveDemoHook() {
  const [currentScenario, setCurrentScenario] = useState(0);
  const [spokenText, setSpokenText] = useState('');
  const [soapSections, setSoapSections] = useState<string[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    const scenario = DEMO_SCENARIOS[currentScenario];
    const words = scenario.spoken.split(' ');
    let wordIndex = 0;
    
    setSpokenText('');
    setSoapSections([]);
    setIsAnimating(true);

    const typingInterval = setInterval(() => {
      if (wordIndex < words.length) {
        setSpokenText(prev => prev + (wordIndex > 0 ? ' ' : '') + words[wordIndex]);
        wordIndex++;

        if (wordIndex === Math.floor(words.length * 0.4)) {
          setSoapSections(['subjective']);
        } else if (wordIndex === Math.floor(words.length * 0.6)) {
          setSoapSections(['subjective', 'objective']);
        } else if (wordIndex === Math.floor(words.length * 0.8)) {
          setSoapSections(['subjective', 'objective', 'assessment']);
        } else if (wordIndex === words.length) {
          setSoapSections(['subjective', 'objective', 'assessment', 'plan']);
          setTimeout(() => {
            setIsAnimating(false);
          }, 2000);
        }
      } else {
        clearInterval(typingInterval);
        setTimeout(() => {
          setCurrentScenario((prev) => (prev + 1) % DEMO_SCENARIOS.length);
        }, 3000);
      }
    }, 80);

    return () => clearInterval(typingInterval);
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
                <h3 className="font-bold text-slate-800 dark:text-slate-100">Doctor Speaking</h3>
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

            {/* Spoken text */}
            <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4 min-h-[200px] font-mono text-sm text-slate-700 dark:text-slate-300">
              {spokenText}
              {isAnimating && <span className="inline-block w-2 h-4 bg-indigo-600 ml-1 animate-pulse" />}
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

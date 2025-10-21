import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "wouter";
import { 
  Mic, FileText, DollarSign, Shield, Brain, Stethoscope, 
  CheckCircle, TrendingUp, Clock, Zap, Target, Award,
  ArrowRight, Play, Sparkles, Activity
} from "lucide-react";

function Demo() {
  const [activeFeature, setActiveFeature] = useState<string>("ai-scribe");

  const features = [
    {
      id: "ai-scribe",
      icon: <Mic className="h-8 w-8" />,
      title: "AI Medical Scribe",
      subtitle: "Real-time transcription with medical intelligence",
      color: "from-blue-500 to-indigo-600",
      benefits: [
        "95%+ accuracy with medical terminology",
        "Speaker diarization (doctor vs patient)",
        "Automatic body part detection",
        "Medical term auto-correction"
      ],
      demo: {
        input: "Patient presents with right knee pain, 8/10 severity, medial joint line tenderness, positive McMurray test...",
        output: "SUBJECTIVE:\nChief Complaint: Right knee pain\nHPI: Patient reports 8/10 severity pain localized to medial aspect...\n\nOBJECTIVE:\nPhysical Exam - Knee:\n• Inspection: No visible deformity\n• Palpation: Medial joint line tenderness present\n• Special Tests: McMurray test positive for medial meniscus pathology..."
      }
    },
    {
      id: "soap-generation",
      icon: <FileText className="h-8 w-8" />,
      title: "Comprehensive SOAP Notes",
      subtitle: "Doctor-grade clinical documentation",
      color: "from-green-500 to-emerald-600",
      benefits: [
        "Structured S.O.A.P. format",
        "MTUS compliance integrated",
        "Pertinent negatives included",
        "Audit-ready documentation"
      ],
      demo: {
        sections: [
          { label: "Subjective", icon: "👤", content: "Patient history, symptoms, timeline" },
          { label: "Objective", icon: "🔍", content: "Physical exam findings, vital signs, imaging" },
          { label: "Assessment", icon: "🎯", content: "Clinical diagnosis, ICD-10 codes, reasoning" },
          { label: "Plan", icon: "📋", content: "Treatment plan, medications, follow-up, work restrictions" }
        ]
      }
    },
    {
      id: "physical-exam",
      icon: <Stethoscope className="h-8 w-8" />,
      title: "Smart Physical Exam",
      subtitle: "AI-powered exam recognition & documentation",
      color: "from-purple-500 to-violet-600",
      benefits: [
        "Auto-detects exam type (knee, shoulder, spine, etc.)",
        "Applies standardized checklists",
        "Infers normal findings when not mentioned",
        "Completeness scoring"
      ],
      demo: {
        detected: "Knee Examination",
        checklist: [
          { test: "Inspection", status: "documented", finding: "No visible deformity" },
          { test: "Range of Motion", status: "documented", finding: "Flexion 0-120°" },
          { test: "McMurray Test", status: "documented", finding: "Positive - medial" },
          { test: "Lachman Test", status: "inferred", finding: "Negative (normal)" },
          { test: "Varus/Valgus Stress", status: "inferred", finding: "Stable (normal)" }
        ],
        score: "85% Complete"
      }
    },
    {
      id: "medical-coding",
      icon: <Activity className="h-8 w-8" />,
      title: "Medical Coding AI",
      subtitle: "Automatic CPT & ICD-10 code generation",
      color: "from-orange-500 to-red-600",
      benefits: [
        "CPT codes with confidence scores",
        "ICD-10 diagnosis codes",
        "Justification for each code",
        "Modifier recommendations"
      ],
      demo: {
        codes: [
          { type: "CPT", code: "29881", description: "Arthroscopy, knee, surgical; with meniscectomy (medial)", confidence: 95 },
          { type: "ICD-10", code: "M23.201", description: "Derangement of meniscus, right knee", confidence: 92 },
          { type: "ICD-10", code: "M25.561", description: "Pain in right knee", confidence: 88 }
        ]
      }
    },
    {
      id: "rfa-approval",
      icon: <Shield className="h-8 w-8" />,
      title: "RFA Approval Analyzer",
      subtitle: "Pre-submission review to reduce denials",
      color: "from-indigo-500 to-purple-600",
      benefits: [
        "Overall approval score (0-100)",
        "Medical necessity assessment",
        "MTUS compliance verification",
        "Specific improvement recommendations"
      ],
      demo: {
        score: 87,
        likelihood: "High",
        metrics: [
          { name: "Medical Necessity", score: 92, status: "strong" },
          { name: "Documentation Completeness", score: 85, status: "good" },
          { name: "MTUS Compliance", score: 84, status: "good" }
        ],
        risks: [
          { severity: "medium", issue: "Conservative treatment timeline could be more detailed", recommendation: "Add specific dates and durations for PT sessions" }
        ]
      }
    },
    {
      id: "billing-optimization",
      icon: <DollarSign className="h-8 w-8" />,
      title: "Billing Optimization",
      subtitle: "Maximize revenue while maintaining compliance",
      color: "from-teal-500 to-cyan-600",
      benefits: [
        "Revenue optimization opportunities",
        "E&M level recommendations",
        "Compliance risk assessment",
        "Documentation gap identification"
      ],
      demo: {
        current: "$425",
        optimized: "$580",
        increase: "$155",
        suggestions: [
          { action: "Upgrade to 99214 (documented medical decision making supports higher level)", impact: "+$75", priority: "High" },
          { action: "Add modifier -25 for separately identifiable E&M", impact: "+$50", priority: "High" },
          { action: "Document additional ROS elements for comprehensive visit", impact: "+$30", priority: "Medium" }
        ]
      }
    }
  ];

  const stats = [
    { label: "Time Saved Per Visit", value: "15 min", icon: <Clock className="h-5 w-5" /> },
    { label: "Documentation Accuracy", value: "95%+", icon: <CheckCircle className="h-5 w-5" /> },
    { label: "Revenue Increase", value: "$155/visit", icon: <TrendingUp className="h-5 w-5" /> },
    { label: "RFA Approval Rate", value: "92%", icon: <Target className="h-5 w-5" /> }
  ];

  const currentFeature = features.find(f => f.id === activeFeature);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 text-white">
        <div className="absolute inset-0 bg-black/10"></div>
        <div className="relative max-w-7xl mx-auto px-6 py-20">
          <div className="text-center">
            <Badge className="mb-4 bg-white/20 text-white border-white/30 px-4 py-1.5">
              <Sparkles className="h-4 w-4 mr-2" />
              Live Interactive Demo
            </Badge>
            <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-white to-blue-100">
              OrthoPal AI Pro
            </h1>
            <p className="text-xl md:text-2xl mb-8 text-blue-100 max-w-3xl mx-auto">
              The most advanced AI-powered medical transcription platform for orthopedic practices
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link href="/signup">
                <Button size="lg" className="bg-white text-indigo-600 hover:bg-blue-50 px-8 py-6 text-lg">
                  <Play className="h-5 w-5 mr-2" />
                  Start Free Trial
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline" className="border-white text-white hover:bg-white/10 px-8 py-6 text-lg">
                  Sign In
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Button>
              </Link>
              <Link href="/features">
                <Button size="lg" variant="ghost" className="text-white hover:bg-white/10 px-8 py-6 text-lg">
                  View All Features
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="flex items-center justify-center mb-2 text-indigo-600">
                  {stat.icon}
                </div>
                <div className="text-3xl font-bold text-gray-900 mb-1">{stat.value}</div>
                <div className="text-sm text-gray-600">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Feature Showcase */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Powerful Features, Seamlessly Integrated
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Explore how OrthoPal AI Pro transforms your clinical workflow
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {features.map((feature) => (
            <Card
              key={feature.id}
              className={`cursor-pointer transition-all duration-300 ${
                activeFeature === feature.id
                  ? 'ring-4 ring-indigo-500 shadow-2xl scale-105'
                  : 'hover:shadow-xl hover:scale-102'
              }`}
              onClick={() => setActiveFeature(feature.id)}
            >
              <CardHeader>
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center text-white mb-4`}>
                  {feature.icon}
                </div>
                <CardTitle className="text-xl mb-2">{feature.title}</CardTitle>
                <p className="text-sm text-gray-600">{feature.subtitle}</p>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {feature.benefits.slice(0, 2).map((benefit, index) => (
                    <li key={index} className="flex items-start text-sm text-gray-700">
                      <CheckCircle className="h-4 w-4 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                      {benefit}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Active Feature Demo */}
        {currentFeature && (
          <Card className="border-4 border-indigo-200 shadow-2xl">
            <CardHeader className={`bg-gradient-to-r ${currentFeature.color} text-white`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {currentFeature.icon}
                  <div>
                    <CardTitle className="text-2xl">{currentFeature.title}</CardTitle>
                    <p className="text-blue-100 mt-1">{currentFeature.subtitle}</p>
                  </div>
                </div>
                <Badge className="bg-white/20 text-white border-white/30 px-4 py-2">
                  <Zap className="h-4 w-4 mr-2" />
                  Interactive Demo
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-6">
                {/* All Benefits */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentFeature.benefits.map((benefit, index) => (
                    <div key={index} className="flex items-start bg-gradient-to-r from-indigo-50 to-purple-50 p-4 rounded-lg">
                      <CheckCircle className="h-5 w-5 text-indigo-600 mr-3 mt-0.5 flex-shrink-0" />
                      <span className="text-gray-800">{benefit}</span>
                    </div>
                  ))}
                </div>

                {/* Feature-Specific Demo */}
                {currentFeature.id === "ai-scribe" && currentFeature.demo && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                        <Mic className="h-5 w-5 mr-2 text-indigo-600" />
                        Doctor's Dictation
                      </h4>
                      <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200 text-sm text-gray-700 font-mono">
                        {currentFeature.demo.input}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                        <Sparkles className="h-5 w-5 mr-2 text-green-600" />
                        AI-Generated SOAP Note
                      </h4>
                      <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-4 rounded-lg border-2 border-green-200 text-sm text-gray-800 font-mono whitespace-pre-line">
                        {currentFeature.demo.output}
                      </div>
                    </div>
                  </div>
                )}

                {currentFeature.id === "soap-generation" && currentFeature.demo?.sections && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {currentFeature.demo.sections.map((section, index) => (
                      <Card key={index} className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200">
                        <CardContent className="p-6">
                          <div className="flex items-center mb-3">
                            <span className="text-3xl mr-3">{section.icon}</span>
                            <h5 className="font-bold text-lg text-gray-900">{section.label}</h5>
                          </div>
                          <p className="text-sm text-gray-700">{section.content}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {currentFeature.id === "physical-exam" && currentFeature.demo && currentFeature.demo.checklist && (
                  <div className="space-y-4">
                    <div className="bg-purple-50 border-2 border-purple-200 rounded-lg p-4">
                      <h4 className="font-semibold text-purple-900 mb-2">Detected Exam: {currentFeature.demo.detected}</h4>
                      <Badge className="bg-purple-600 text-white">{currentFeature.demo.score}</Badge>
                    </div>
                    <div className="space-y-2">
                      {currentFeature.demo.checklist.map((item, index) => (
                        <div key={index} className="flex items-center justify-between bg-white border border-gray-200 p-4 rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${item.status === 'documented' ? 'bg-green-500' : 'bg-blue-400'}`}></div>
                            <span className="font-medium text-gray-900">{item.test}</span>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-700">{item.finding}</p>
                            <p className="text-xs text-gray-500">{item.status === 'documented' ? '✓ Documented' : '◐ Inferred as normal'}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {currentFeature.id === "medical-coding" && currentFeature.demo?.codes && (
                  <div className="space-y-3">
                    {currentFeature.demo.codes.map((code, index) => (
                      <Card key={index} className="bg-gradient-to-r from-orange-50 to-red-50 border-2 border-orange-200">
                        <CardContent className="p-6">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <Badge className="bg-orange-600 text-white">{code.type}</Badge>
                                <span className="font-bold text-2xl text-gray-900">{code.code}</span>
                              </div>
                              <p className="text-gray-700">{code.description}</p>
                            </div>
                            <div className="text-right">
                              <div className="text-3xl font-bold text-orange-600">{code.confidence}%</div>
                              <p className="text-xs text-gray-600">Confidence</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {currentFeature.id === "rfa-approval" && currentFeature.demo && currentFeature.demo.metrics && (
                  <div className="space-y-6">
                    <div className="text-center bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-2xl p-8">
                      <h3 className="text-lg mb-2">Overall Approval Score</h3>
                      <div className="text-6xl font-bold mb-2">{currentFeature.demo.score}</div>
                      <Badge className="bg-white/20 text-white border-white/30 px-6 py-2 text-lg">
                        {currentFeature.demo.likelihood} Likelihood
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {currentFeature.demo.metrics.map((metric, index) => (
                        <Card key={index} className="border-2 border-indigo-200">
                          <CardContent className="p-6 text-center">
                            <p className="text-sm text-gray-600 mb-2">{metric.name}</p>
                            <p className="text-4xl font-bold text-indigo-600 mb-2">{metric.score}%</p>
                            <Badge className={metric.status === 'strong' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}>
                              {metric.status}
                            </Badge>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                    {currentFeature.demo.risks && currentFeature.demo.risks.map((risk, index) => (
                      <Card key={index} className="border-l-4 border-l-yellow-500 bg-yellow-50">
                        <CardContent className="p-6">
                          <div className="flex items-start gap-4">
                            <Badge className="bg-yellow-600 text-white">{risk.severity}</Badge>
                            <div className="flex-1">
                              <p className="font-semibold text-gray-900 mb-2">{risk.issue}</p>
                              <div className="bg-blue-50 p-3 rounded-lg">
                                <p className="text-sm text-blue-900"><strong>Recommendation:</strong> {risk.recommendation}</p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {currentFeature.id === "billing-optimization" && currentFeature.demo && currentFeature.demo.suggestions && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-6 text-center">
                      <Card className="bg-gray-50">
                        <CardContent className="p-6">
                          <p className="text-sm text-gray-600 mb-2">Current Revenue</p>
                          <p className="text-3xl font-bold text-gray-900">{currentFeature.demo.current}</p>
                        </CardContent>
                      </Card>
                      <Card className="bg-gradient-to-br from-teal-500 to-cyan-600 text-white">
                        <CardContent className="p-6">
                          <p className="text-sm text-teal-100 mb-2">Optimized Revenue</p>
                          <p className="text-3xl font-bold">{currentFeature.demo.optimized}</p>
                        </CardContent>
                      </Card>
                      <Card className="bg-green-50">
                        <CardContent className="p-6">
                          <p className="text-sm text-gray-600 mb-2">Potential Increase</p>
                          <p className="text-3xl font-bold text-green-600">{currentFeature.demo.increase}</p>
                        </CardContent>
                      </Card>
                    </div>
                    <div className="space-y-3">
                      {currentFeature.demo.suggestions.map((suggestion, index) => (
                        <Card key={index} className="border-l-4 border-l-teal-500 bg-gradient-to-r from-teal-50 to-cyan-50">
                          <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                  <Badge className={suggestion.priority === 'High' ? 'bg-red-600 text-white' : 'bg-yellow-600 text-white'}>
                                    {suggestion.priority} Priority
                                  </Badge>
                                  <span className="font-bold text-teal-600 text-xl">{suggestion.impact}</span>
                                </div>
                                <p className="text-gray-700">{suggestion.action}</p>
                              </div>
                              <CheckCircle className="h-8 w-8 text-teal-600" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 text-white py-20">
        <div className="max-w-4xl mx-auto text-center px-6">
          <Award className="h-16 w-16 mx-auto mb-6" />
          <h2 className="text-4xl font-bold mb-6">Ready to Transform Your Practice?</h2>
          <p className="text-xl text-blue-100 mb-8">
            Join orthopedic practices saving 15 minutes per visit while improving documentation quality and revenue
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link href="/signup">
              <Button size="lg" className="bg-white text-indigo-600 hover:bg-blue-50 px-8 py-6 text-lg">
                <Play className="h-5 w-5 mr-2" />
                Start Free Trial
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white/10 px-8 py-6 text-lg">
                Sign In
                <ArrowRight className="h-5 w-5 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Demo;

import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";

interface DailyStats {
  todayNotes: number;
  timeSaved: number;
  accuracy: number;
}

export default function QuickStats() {
  const { data: stats, isLoading } = useQuery<DailyStats>({
    queryKey: ["/api/stats/today"],
    refetchInterval: 60000 // Refresh every minute
  });

  if (isLoading || !stats) {
    return (
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Today's Summary</h3>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-slate-200 rounded-lg"></div>
                  <div className="flex-1">
                    <div className="h-4 bg-slate-200 rounded mb-1"></div>
                    <div className="h-3 bg-slate-200 rounded w-20"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const statItems = [
    {
      icon: "fas fa-file-alt",
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      value: stats.todayNotes.toString(),
      label: "Notes Created",
      description: "Transcription sessions completed today"
    },
    {
      icon: "fas fa-clock",
      iconBg: "bg-green-50",
      iconColor: "text-green-600",
      value: `${stats.timeSaved}h`,
      label: "Time Saved",
      description: "Estimated documentation time saved"
    },
    {
      icon: "fas fa-percentage",
      iconBg: "bg-yellow-50",
      iconColor: "text-yellow-600",
      value: `${stats.accuracy}%`,
      label: "Avg Accuracy",
      description: "Average transcription confidence today"
    }
  ];

  return (
    <Card className="card-hover transition-enhanced relative">
      <CardContent className="p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4 gradient-text">Today's Summary</h3>
        <div className="space-y-4">
          {statItems.map((item, index) => (
            <div key={index} className={`flex items-center space-x-3 slide-in-up interactive-hover float-animation float-delay-${index + 1}`}>
              <div className={`w-10 h-10 ${item.iconBg} rounded-lg flex items-center justify-center pulse-enhanced animate-button`}>
                <i className={`${item.icon} ${item.iconColor}`}></i>
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">{item.value}</p>
                <p className="text-sm text-slate-500">{item.label}</p>
              </div>
            </div>
          ))}
        </div>
        
        {stats.todayNotes > 0 && (
          <div className="mt-6 p-3 bg-blue-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <i className="fas fa-trophy text-blue-600"></i>
              <span className="text-sm font-medium text-blue-900">
                Great work today!
              </span>
            </div>
            <p className="text-sm text-blue-700 mt-1">
              You've completed {stats.todayNotes} transcription{stats.todayNotes > 1 ? 's' : ''} with {stats.accuracy}% average accuracy.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

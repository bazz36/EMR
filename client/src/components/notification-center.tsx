import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Bell, BellOff, Check, CheckCheck, Trash2, Settings, X, AlertCircle, AlertTriangle, Info, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import type { Notification } from "@shared/schema";

const priorityConfig = {
  critical: { icon: AlertCircle, color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-950/30", badgeVariant: "destructive" as const },
  high: { icon: AlertTriangle, color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-950/30", badgeVariant: "default" as const },
  normal: { icon: Info, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-950/30", badgeVariant: "secondary" as const },
  low: { icon: Clock, color: "text-gray-600 dark:text-gray-400", bg: "bg-gray-50 dark:bg-gray-950/30", badgeVariant: "outline" as const },
};

const typeLabels: Record<string, string> = {
  appointment_reminder: "Appointment",
  critical_alert: "Critical Alert",
  abnormal_lab: "Lab Results",
  session_completed: "Session Complete",
  soap_note_ready: "SOAP Note Ready",
  system_update: "System Update",
};

export function NotificationCenter() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");

  const { data: allNotifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    refetchInterval: 30000, // Poll every 30 seconds
  });

  const { data: unreadNotifications = [] } = useQuery<Notification[]>({
    queryKey: ["/api/notifications/unread"],
    refetchInterval: 30000,
  });

  const { data: unreadCountData } = useQuery<{ count: number }>({
    queryKey: ["/api/notifications/unread/count"],
    refetchInterval: 30000,
  });

  const unreadCount = unreadCountData?.count || 0;

  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/notifications/${id}/read`, {
        method: "PATCH",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread/count"] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("/api/notifications/read-all", {
        method: "PATCH",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread/count"] });
      toast({
        title: "All notifications marked as read",
        description: "Your notification inbox is now clear.",
      });
    },
  });

  const deleteNotificationMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/notifications/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread/count"] });
    },
  });

  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("/api/notifications", {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread/count"] });
      toast({
        title: "All notifications deleted",
        description: "Your notification inbox has been cleared.",
      });
    },
  });

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.isRead) {
      await markAsReadMutation.mutateAsync(notification.id);
    }
    
    if (notification.actionUrl) {
      setIsOpen(false);
      setLocation(notification.actionUrl);
    }
  };

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(date).toLocaleDateString();
  };

  const displayNotifications = activeTab === "all" ? allNotifications : unreadNotifications;

  const renderNotification = (notification: Notification) => {
    const config = priorityConfig[notification.priority as keyof typeof priorityConfig] || priorityConfig.normal;
    const Icon = config.icon;

    return (
      <motion.div
        key={notification.id}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -100 }}
        className={`p-4 rounded-lg border ${!notification.isRead ? config.bg : "bg-gray-50/50 dark:bg-gray-900/20"} transition-all hover:shadow-md cursor-pointer group`}
        onClick={() => handleNotificationClick(notification)}
        data-testid={`notification-${notification.id}`}
      >
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-full ${config.bg}`}>
            <Icon className={`h-4 w-4 ${config.icon === Bell ? config.color : config.color}`} />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className={`font-semibold text-sm ${!notification.isRead ? "text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-400"}`}>
                  {notification.title}
                </h4>
                <Badge variant={config.badgeVariant} className="text-xs">
                  {typeLabels[notification.type] || notification.type}
                </Badge>
                {!notification.isRead && (
                  <div className="h-2 w-2 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                )}
              </div>
              <span className="text-xs text-gray-500 whitespace-nowrap">
                {formatTimeAgo(notification.createdAt)}
              </span>
            </div>
            
            <p className={`text-sm ${!notification.isRead ? "text-gray-700 dark:text-gray-300" : "text-gray-500 dark:text-gray-500"}`}>
              {notification.message}
            </p>
            
            <div className="flex items-center gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
              {!notification.isRead && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    markAsReadMutation.mutate(notification.id);
                  }}
                  data-testid={`button-mark-read-${notification.id}`}
                >
                  <Check className="h-3 w-3 mr-1" />
                  Mark Read
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteNotificationMutation.mutate(notification.id);
                }}
                data-testid={`button-delete-${notification.id}`}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="relative"
          data-testid="button-notification-center"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center font-semibold"
              data-testid="badge-unread-count"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </motion.span>
          )}
        </Button>
      </PopoverTrigger>
      
      <PopoverContent className="w-[420px] p-0" align="end">
        <Card className="border-0 shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Notifications</CardTitle>
                <CardDescription className="text-sm">
                  {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}` : "You're all caught up!"}
                </CardDescription>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setLocation("/notification-settings")}
                  title="Notification Settings"
                  data-testid="button-notification-settings"
                >
                  <Settings className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setIsOpen(false)}
                  data-testid="button-close-notifications"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          
          <Separator />
          
          <CardContent className="p-0">
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "all" | "unread")} className="w-full">
              <div className="px-4 pt-3">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="all" data-testid="tab-all-notifications">
                    All ({allNotifications.length})
                  </TabsTrigger>
                  <TabsTrigger value="unread" data-testid="tab-unread-notifications">
                    Unread ({unreadNotifications.length})
                  </TabsTrigger>
                </TabsList>
              </div>
              
              <div className="px-4 py-2 flex items-center justify-between">
                {displayNotifications.length > 0 && (
                  <>
                    {activeTab === "all" && unreadCount > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => markAllAsReadMutation.mutate()}
                        disabled={markAllAsReadMutation.isPending}
                        data-testid="button-mark-all-read"
                      >
                        <CheckCheck className="h-3 w-3 mr-1" />
                        Mark all as read
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 ml-auto"
                      onClick={() => {
                        if (confirm("Are you sure you want to delete all notifications?")) {
                          deleteAllMutation.mutate();
                        }
                      }}
                      disabled={deleteAllMutation.isPending}
                      data-testid="button-delete-all"
                    >
                      <Trash2 className="h-3 w-3 mr-1" />
                      Delete all
                    </Button>
                  </>
                )}
              </div>
              
              <TabsContent value="all" className="m-0">
                <ScrollArea className="h-[400px]">
                  <div className="px-4 pb-4 space-y-3">
                    {isLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      </div>
                    ) : displayNotifications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <BellOff className="h-12 w-12 text-gray-300 dark:text-gray-700 mb-3" />
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">No notifications</p>
                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">You're all caught up!</p>
                      </div>
                    ) : (
                      <AnimatePresence>
                        {displayNotifications.map(renderNotification)}
                      </AnimatePresence>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
              
              <TabsContent value="unread" className="m-0">
                <ScrollArea className="h-[400px]">
                  <div className="px-4 pb-4 space-y-3">
                    {isLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      </div>
                    ) : displayNotifications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <CheckCheck className="h-12 w-12 text-green-500 mb-3" />
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">All caught up!</p>
                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">No unread notifications</p>
                      </div>
                    ) : (
                      <AnimatePresence>
                        {displayNotifications.map(renderNotification)}
                      </AnimatePresence>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </PopoverContent>
    </Popover>
  );
}

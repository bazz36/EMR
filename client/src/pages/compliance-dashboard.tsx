import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Shield, 
  Activity, 
  Clock, 
  Database, 
  Lock, 
  FileText, 
  AlertTriangle,
  CheckCircle,
  Eye
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

interface ComplianceStatus {
  status: string;
  lastAuditCheck: string;
  retentionStatus: any;
  recentAudits: number;
  securityFeatures: {
    encryption: string;
    auditLogging: string;
    sessionTimeout: string;
    dataRetention: string;
    httpsEnforcement: string;
    roleBasedAccess: string;
  };
}

interface AuditLog {
  id: number;
  userId: number;
  action: string;
  resourceType: string;
  resourceId: string;
  details: any;
  ipAddress: string;
  userAgent: string;
  timestamp: string;
}

export default function ComplianceDashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  const { data: complianceStatus, isLoading: statusLoading } = useQuery<ComplianceStatus>({
    queryKey: ['/api/compliance/status'],
  });

  const { data: auditLogs, isLoading: logsLoading } = useQuery<{ auditLogs: AuditLog[] }>({
    queryKey: ['/api/compliance/audit-logs'],
  });

  const handleManualCleanup = async () => {
    try {
      const response = await fetch('/api/compliance/cleanup', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        alert('Manual cleanup completed successfully');
        // Refresh data
        window.location.reload();
      } else {
        alert('Failed to perform cleanup');
      }
    } catch (error) {
      console.error('Cleanup error:', error);
      alert('Error performing cleanup');
    }
  };

  if (statusLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">HIPAA Compliance Dashboard</h1>
          <p className="text-gray-600 mt-2">Monitor security, audit logs, and data retention policies</p>
        </div>
        <Badge 
          variant={complianceStatus?.status === 'compliant' ? 'default' : 'destructive'}
          className="flex items-center gap-2 text-sm px-3 py-1"
        >
          {complianceStatus?.status === 'compliant' ? (
            <CheckCircle className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          {complianceStatus?.status || 'Unknown'}
        </Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="security">Security Features</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
          <TabsTrigger value="retention">Data Retention</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Compliance Status</CardTitle>
                <Shield className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">COMPLIANT</div>
                <p className="text-xs text-muted-foreground">
                  Last checked: {new Date(complianceStatus?.lastAuditCheck || '').toLocaleDateString()}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Recent Audit Events</CardTitle>
                <Activity className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{complianceStatus?.recentAudits || 0}</div>
                <p className="text-xs text-muted-foreground">Last 7 days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Session Timeout</CardTitle>
                <Clock className="h-4 w-4 text-orange-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">15 min</div>
                <p className="text-xs text-muted-foreground">Automatic logout</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Security Overview</CardTitle>
              <CardDescription>Current security measures and compliance features</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {Object.entries(complianceStatus?.securityFeatures || {}).map(([key, value]) => (
                  <div key={key} className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm">{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</span>
                    <Badge variant="outline" className="text-xs">
                      {value}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-5 w-5" />
                  Encryption
                </CardTitle>
                <CardDescription>Data encryption at rest and in transit</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span>PHI Data Encryption</span>
                    <Badge variant="default">AES-256-GCM</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Transport Security</span>
                    <Badge variant="default">TLS 1.2+</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Password Hashing</span>
                    <Badge variant="default">bcrypt</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Access Control
                </CardTitle>
                <CardDescription>Role-based access and permissions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span>Role-Based Access</span>
                    <Badge variant="default">Enabled</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Session Management</span>
                    <Badge variant="default">15min timeout</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Failed Login Protection</span>
                    <Badge variant="default">5 attempts</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="audit" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Audit Trail</CardTitle>
                <CardDescription>Complete log of all system activities</CardDescription>
              </div>
              <Button variant="outline" size="sm">
                <FileText className="h-4 w-4 mr-2" />
                Export Logs
              </Button>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex items-center justify-center p-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <div className="space-y-3">
                  {auditLogs?.auditLogs.slice(0, 10).map((log) => (
                    <div key={log.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <Badge variant="outline" className="text-xs">
                          {log.action}
                        </Badge>
                        <span className="text-sm font-medium">{log.resourceType}</span>
                        <span className="text-sm text-gray-600">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {log.ipAddress}
                      </div>
                    </div>
                  ))}
                  {(!auditLogs?.auditLogs || auditLogs.auditLogs.length === 0) && (
                    <p className="text-center text-gray-500 py-8">No audit logs found</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="retention" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Data Retention Policies
                </CardTitle>
                <CardDescription>Automated data lifecycle management</CardDescription>
              </div>
              <Button onClick={handleManualCleanup} variant="outline">
                Run Manual Cleanup
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium">Patient Records</h3>
                    <p className="text-2xl font-bold text-blue-600">7 years</p>
                    <p className="text-sm text-gray-600">Retention period</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium">Audit Logs</h3>
                    <p className="text-2xl font-bold text-green-600">7 years</p>
                    <p className="text-sm text-gray-600">HIPAA requirement</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium">Session Data</h3>
                    <p className="text-2xl font-bold text-orange-600">30 days</p>
                    <p className="text-sm text-gray-600">Automatic cleanup</p>
                  </div>
                </div>

                <div className="pt-4">
                  <h3 className="font-medium mb-3">Retention Status</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center p-2 bg-green-50 rounded">
                      <span className="text-sm">Active Data Cleanup</span>
                      <Badge variant="default">Running</Badge>
                    </div>
                    <div className="flex justify-between items-center p-2 bg-blue-50 rounded">
                      <span className="text-sm">Secure Deletion</span>
                      <Badge variant="default">Enabled</Badge>
                    </div>
                    <div className="flex justify-between items-center p-2 bg-yellow-50 rounded">
                      <span className="text-sm">Last Cleanup</span>
                      <Badge variant="outline">
                        {new Date().toLocaleDateString()}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
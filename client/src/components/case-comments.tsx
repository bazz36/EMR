import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { MessageSquare, Send, Trash2, Edit, Lock, Users } from "lucide-react";
import { type CaseComment } from "@shared/schema";

interface CaseCommentsProps {
  sessionId: string;
  patientId: string;
}

export function CaseComments({ sessionId, patientId }: CaseCommentsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  // Fetch comments for this session
  const { data: comments = [], isLoading } = useQuery<CaseComment[]>({
    queryKey: ["/api/sessions", sessionId, "comments"],
    enabled: !!sessionId
  });

  // Create comment mutation
  const createCommentMutation = useMutation({
    mutationFn: async (data: { comment: string; isPrivate: boolean }) => {
      const response = await apiRequest("POST", `/api/sessions/${sessionId}/comments`, {
        patientId,
        comment: data.comment,
        isPrivate: data.isPrivate,
        mentionedUserIds: []
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "comments"] });
      setNewComment("");
      setIsPrivate(false);
      toast({
        title: "Comment Added",
        description: "Your comment has been added to the case."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add comment",
        variant: "destructive"
      });
    }
  });

  // Update comment mutation
  const updateCommentMutation = useMutation({
    mutationFn: async ({ id, comment }: { id: string; comment: string }) => {
      const response = await apiRequest("PATCH", `/api/comments/${id}`, { comment });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "comments"] });
      setEditingId(null);
      setEditText("");
      toast({
        title: "Comment Updated",
        description: "Your comment has been updated."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update comment",
        variant: "destructive"
      });
    }
  });

  // Delete comment mutation
  const deleteCommentMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/comments/${id}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", sessionId, "comments"] });
      toast({
        title: "Comment Deleted",
        description: "The comment has been removed."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete comment",
        variant: "destructive"
      });
    }
  });

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    createCommentMutation.mutate({
      comment: newComment,
      isPrivate
    });
  };

  const handleUpdateComment = (id: string) => {
    if (!editText.trim()) return;
    updateCommentMutation.mutate({ id, comment: editText });
  };

  const handleDeleteComment = (id: string) => {
    if (confirm("Are you sure you want to delete this comment?")) {
      deleteCommentMutation.mutate(id);
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <Card className="mt-6" data-testid="card-case-comments">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-indigo-600" />
          Care Team Comments ({comments.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Add New Comment */}
        <div className="space-y-4 mb-6">
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment to collaborate with your care team..."
            className="min-h-[100px]"
            data-testid="textarea-new-comment"
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="isPrivate"
                checked={isPrivate}
                onCheckedChange={(checked) => setIsPrivate(checked as boolean)}
                data-testid="checkbox-private-comment"
              />
              <Label htmlFor="isPrivate" className="text-sm font-normal cursor-pointer flex items-center gap-1">
                <Lock className="h-4 w-4" />
                Private (Only visible to you)
              </Label>
            </div>
            <Button
              onClick={handleAddComment}
              disabled={!newComment.trim() || createCommentMutation.isPending}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
              data-testid="button-add-comment"
            >
              <Send className="h-4 w-4 mr-2" />
              Add Comment
            </Button>
          </div>
        </div>

        {/* Comments List */}
        {isLoading ? (
          <div className="text-center py-8 text-slate-500">
            Loading comments...
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-8 text-slate-500 border-2 border-dashed rounded-lg">
            <Users className="h-12 w-12 mx-auto mb-3 text-slate-400" />
            <p className="text-sm">No comments yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {comments.map((comment) => (
              <div
                key={comment.id}
                className={`p-4 rounded-lg border ${
                  comment.isPrivate
                    ? "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800"
                    : "bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700"
                }`}
                data-testid={`comment-${comment.id}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {comment.userName}
                      </span>
                      {comment.isPrivate && (
                        <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/50 dark:text-amber-200">
                          <Lock className="h-3 w-3 mr-1" />
                          Private
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(comment.createdAt)}
                      {comment.updatedAt && comment.updatedAt !== comment.createdAt && " (edited)"}
                    </p>
                  </div>
                  {comment.userId?.toString() === user?.id?.toString() && (
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditText(comment.comment);
                        }}
                        className="h-8 px-2 text-slate-600 hover:text-indigo-600 dark:text-slate-400"
                        data-testid={`button-edit-comment-${comment.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteComment(comment.id)}
                        className="h-8 px-2 text-slate-600 hover:text-red-600 dark:text-slate-400"
                        data-testid={`button-delete-comment-${comment.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>

                {editingId === comment.id ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="min-h-[80px]"
                      data-testid={`textarea-edit-comment-${comment.id}`}
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleUpdateComment(comment.id)}
                        disabled={!editText.trim() || updateCommentMutation.isPending}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white"
                        data-testid={`button-save-edit-${comment.id}`}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingId(null);
                          setEditText("");
                        }}
                        data-testid={`button-cancel-edit-${comment.id}`}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {comment.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

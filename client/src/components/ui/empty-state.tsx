import { ReactNode } from "react";
import { Button } from "./button";
import { Link } from "wouter";
import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  illustration?: ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  illustration
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {illustration || (
        <div className="relative mb-6">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 blur-3xl rounded-full"></div>
          <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-900/30 dark:to-purple-900/30 flex items-center justify-center backdrop-blur-sm border border-indigo-200/50 dark:border-indigo-700/50">
            <Icon className="h-12 w-12 text-indigo-600 dark:text-indigo-400" />
          </div>
        </div>
      )}
      
      <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-3">
        {title}
      </h3>
      <p className="text-base text-gray-600 dark:text-gray-400 mb-8 max-w-md">
        {description}
      </p>
      
      {(actionLabel && (actionHref || onAction)) && (
        actionHref ? (
          <Link href={actionHref}>
            <Button 
              size="lg" 
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg"
            >
              {actionLabel}
            </Button>
          </Link>
        ) : (
          <Button 
            size="lg" 
            onClick={onAction}
            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg"
          >
            {actionLabel}
          </Button>
        )
      )}
    </div>
  );
}

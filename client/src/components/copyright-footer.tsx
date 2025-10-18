export default function CopyrightFooter() {
  return (
    <footer className="fixed bottom-0 left-0 right-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-t border-slate-200/50 dark:border-slate-700/50">
      <div className="px-4 py-2">
        <p className="text-xs text-center text-slate-500 dark:text-slate-400">
          © {new Date().getFullYear()} All rights reserved to ATTUMMEDICAL INC.
        </p>
      </div>
    </footer>
  );
}
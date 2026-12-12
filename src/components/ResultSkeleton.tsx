"use client";

export function ResultSkeleton() {
    return (
        <div className="space-y-5 animate-pulse">
            {/* Risk Score Skeleton */}
            <div className="bg-white rounded-xl p-6 space-y-3">
                <div className="h-6 bg-slate-200 rounded w-1/3" />
                <div className="h-2 bg-slate-200 rounded w-full" />
                <div className="h-4 bg-slate-200 rounded w-5/6" />
            </div>

            {/* Key Facts Skeleton */}
            <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="bg-white rounded-lg p-3 space-y-2">
                        <div className="h-4 bg-slate-200 rounded w-1/4" />
                        <div className="h-3 bg-slate-200 rounded w-3/4" />
                    </div>
                ))}
            </div>

            {/* Red Flags Skeleton */}
            <div className="space-y-3">
                {[1, 2].map((i) => (
                    <div key={i} className="bg-slate-50 rounded-xl p-4 space-y-3">
                        <div className="h-4 bg-slate-200 rounded w-1/2" />
                        <div className="h-3 bg-slate-200 rounded w-full" />
                        <div className="h-3 bg-slate-200 rounded w-5/6" />
                        <div className="h-8 bg-slate-200 rounded w-1/4" />
                    </div>
                ))}
            </div>

            {/* Reply Draft Skeleton */}
            <div className="bg-slate-900 rounded-xl p-6 space-y-3">
                <div className="h-4 bg-slate-700 rounded w-1/4" />
                <div className="h-3 bg-slate-700 rounded w-full" />
                <div className="h-3 bg-slate-700 rounded w-full" />
                <div className="h-3 bg-slate-700 rounded w-3/4" />
            </div>
        </div>
    );
}
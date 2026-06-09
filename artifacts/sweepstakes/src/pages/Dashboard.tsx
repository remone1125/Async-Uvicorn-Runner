import { 
  useGetContestStats, 
  useGetEntryStats 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, TrendingUp, DollarSign, Target, Activity, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { data: contestStats, isLoading: loadingContests } = useGetContestStats();
  const { data: entryStats, isLoading: loadingEntries } = useGetEntryStats();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight">SYSTEM_STATUS</h2>
          <p className="text-sm text-muted-foreground">Overview of current operations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="WIN RATE"
          value={loadingEntries ? null : `${(entryStats?.winRate || 0).toFixed(2)}%`}
          icon={TrendingUp}
          trend={loadingEntries ? null : `${entryStats?.wins || 0} WINS`}
          testId="stat-winrate"
        />
        <StatCard
          title="TOTAL VALUE WON"
          value={loadingEntries ? null : `$${(entryStats?.totalValueWon || 0).toLocaleString()}`}
          icon={DollarSign}
          trend="USD"
          testId="stat-value"
        />
        <StatCard
          title="PENDING ENTRIES"
          value={loadingEntries ? null : entryStats?.pending}
          icon={Activity}
          trend="AWAITING RESOLUTION"
          testId="stat-pending"
        />
        <StatCard
          title="TOTAL CONTESTS"
          value={loadingContests ? null : contestStats?.total}
          icon={Target}
          trend="TRACKED"
          testId="stat-contests"
        />
        <StatCard
          title="AMOE OPPORTUNITIES"
          value={loadingContests ? null : contestStats?.amoeCount}
          icon={Zap}
          trend="AVAILABLE"
          testId="stat-amoe"
        />
        <StatCard
          title="AVG CONTEST SCORE"
          value={loadingContests ? null : contestStats?.avgScore.toFixed(1)}
          icon={Trophy}
          trend="SYSTEM RATING"
          testId="stat-score"
        />
      </div>

      {!loadingContests && contestStats?.topContest && (
        <div className="mt-8 border border-primary/20 bg-primary/5 p-6 rounded-md">
          <h3 className="text-sm font-bold text-primary mb-4 flex items-center gap-2">
            <Zap className="w-4 h-4" /> HIGHEST RATED TARGET
          </h3>
          <div className="flex justify-between items-center">
            <div>
              <div className="text-xl font-bold text-foreground">{contestStats.topContest.title}</div>
              <div className="text-sm text-muted-foreground">{contestStats.topContest.sponsor} • {contestStats.topContest.prize}</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-primary">{contestStats.topContest.score.toFixed(0)}</div>
              <div className="text-xs text-primary/70">SCORE</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, trend, testId }: any) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur" data-testid={testId}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-primary/70" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-foreground">
          {value === null ? <Skeleton className="h-8 w-24 bg-muted" /> : value}
        </div>
        <div className="text-xs text-muted-foreground mt-1">
          {trend === null ? <Skeleton className="h-3 w-16 bg-muted mt-2" /> : trend}
        </div>
      </CardContent>
    </Card>
  );
}

import { useState } from "react";
import { 
  useListContests, 
  useDiscoverContests, 
  useCreateEntry,
  getListContestsQueryKey,
  getListEntriesQueryKey,
  getGetContestStatsQueryKey,
  getGetEntryStatsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ExternalLink, Check, Search, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Contests() {
  const [localOnly, setLocalOnly] = useState(false);
  const [amoeOnly, setAmoeOnly] = useState(false);
  const [lowEffortOnly, setLowEffortOnly] = useState(false);
  const [minScore, setMinScore] = useState<number | undefined>(undefined);

  const { data: contests, isLoading } = useListContests({
    local_only: localOnly || undefined,
    amoe_only: amoeOnly || undefined,
    low_effort_only: lowEffortOnly || undefined,
    min_score: minScore
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const discover = useDiscoverContests();
  const createEntry = useCreateEntry();

  const handleDiscover = () => {
    discover.mutate(undefined, {
      onSuccess: (res) => {
        toast({
          title: "Discovery Complete",
          description: res.message,
        });
        queryClient.invalidateQueries({ queryKey: getListContestsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetContestStatsQueryKey() });
      },
      onError: () => {
        toast({
          title: "Discovery Failed",
          description: "Could not complete discovery. Please try again.",
          variant: "destructive"
        });
      }
    });
  };

  const handleMarkEntered = (contestId: number) => {
    createEntry.mutate({ data: { contestId } }, {
      onSuccess: () => {
        toast({ title: "Entry Logged", description: "Target marked as entered." });
        queryClient.invalidateQueries({ queryKey: getListContestsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListEntriesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetEntryStatsQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground tracking-tight">ACTIVE_TARGETS</h2>
          <p className="text-sm text-muted-foreground">Available contests sorted by score</p>
        </div>
        <Button 
          onClick={handleDiscover} 
          disabled={discover.isPending}
          className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold tracking-wider"
          data-testid="button-discover"
        >
          {discover.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
          RUN DISCOVERY
        </Button>
      </div>

      <Card className="bg-card/50 border-border/50">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <div className="flex items-center space-x-2">
            <Switch id="local" checked={localOnly} onCheckedChange={setLocalOnly} data-testid="filter-local" />
            <Label htmlFor="local" className="text-xs uppercase tracking-wider text-muted-foreground">Local Only</Label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch id="amoe" checked={amoeOnly} onCheckedChange={setAmoeOnly} data-testid="filter-amoe" />
            <Label htmlFor="amoe" className="text-xs uppercase tracking-wider text-muted-foreground">AMOE Only</Label>
          </div>
          <div className="flex items-center space-x-2">
            <Switch id="effort" checked={lowEffortOnly} onCheckedChange={setLowEffortOnly} data-testid="filter-effort" />
            <Label htmlFor="effort" className="text-xs uppercase tracking-wider text-muted-foreground">Low Effort</Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="score" className="text-xs uppercase tracking-wider text-muted-foreground">Min Score</Label>
            <Input 
              id="score" 
              type="number" 
              placeholder="0" 
              className="h-8 bg-background border-border/50 font-mono text-sm"
              value={minScore || ""}
              onChange={(e) => setMinScore(e.target.value ? Number(e.target.value) : undefined)}
              data-testid="filter-score"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="bg-card border-border/50">
              <CardContent className="p-6">
                <Skeleton className="h-6 w-3/4 mb-4 bg-muted" />
                <Skeleton className="h-4 w-1/2 mb-2 bg-muted" />
                <Skeleton className="h-4 w-1/4 bg-muted" />
              </CardContent>
            </Card>
          ))
        ) : contests?.length === 0 ? (
          <div className="col-span-full py-12 text-center border border-dashed border-border rounded-md text-muted-foreground">
            NO_TARGETS_FOUND. Adjust filters or run discovery.
          </div>
        ) : (
          contests?.map((contest) => (
            <Card key={contest.id} className="bg-card border-border/50 flex flex-col relative overflow-hidden" data-testid={`card-contest-${contest.id}`}>
              {contest.entered && (
                <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-1 flex items-center gap-1 rounded-bl-sm z-10">
                  <Check className="w-3 h-3" /> ENTERED
                </div>
              )}
              <CardContent className="p-6 flex-1">
                <div className="flex justify-between items-start mb-4">
                  <div className="pr-16">
                    <h3 className="font-bold text-lg text-foreground line-clamp-2">{contest.title}</h3>
                    <p className="text-sm text-secondary font-medium tracking-wide mt-1">{contest.sponsor}</p>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <div className="text-2xl font-black text-primary leading-none">{contest.score.toFixed(0)}</div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">SCORE</div>
                  </div>
                </div>
                
                <div className="text-sm text-muted-foreground mb-4 font-sans line-clamp-2 border-l-2 border-border pl-3 py-1">
                  Prize: <span className="text-foreground">{contest.prize}</span>
                </div>
                
                <div className="flex flex-wrap gap-2 mt-auto">
                  <Badge variant="outline" className="border-border text-muted-foreground text-[10px] font-mono rounded-sm">
                    {contest.effortLevel.toUpperCase()} EFFORT
                  </Badge>
                  <Badge variant="outline" className="border-border text-muted-foreground text-[10px] font-mono rounded-sm">
                    {contest.competitionLevel.toUpperCase()} COMP
                  </Badge>
                  {contest.amoe && (
                    <Badge variant="secondary" className="bg-secondary/10 text-secondary border-secondary/20 text-[10px] font-mono rounded-sm">
                      <Zap className="w-3 h-3 mr-1" /> AMOE
                    </Badge>
                  )}
                  {contest.valueEstimate > 0 && (
                    <Badge variant="outline" className="border-primary/30 text-primary text-[10px] font-mono rounded-sm">
                      ${contest.valueEstimate.toLocaleString()}
                    </Badge>
                  )}
                </div>
              </CardContent>
              <CardFooter className="p-0 border-t border-border/50 bg-background/30 flex">
                <a 
                  href={contest.url} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex-1 py-3 text-center text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex items-center justify-center gap-2 border-r border-border/50"
                  data-testid={`link-url-${contest.id}`}
                >
                  <ExternalLink className="w-4 h-4" /> LINK
                </a>
                <button 
                  disabled={contest.entered || createEntry.isPending}
                  onClick={() => handleMarkEntered(contest.id)}
                  className="flex-1 py-3 text-center text-sm font-bold text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  data-testid={`btn-enter-${contest.id}`}
                >
                  {contest.entered ? "ENTERED" : "MARK ENTERED"}
                </button>
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

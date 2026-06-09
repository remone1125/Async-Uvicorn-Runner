import { 
  useListEntries, 
  useUpdateEntry,
  getListEntriesQueryKey,
  getGetEntryStatsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Trophy, XCircle, Clock, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
type EntryOutcome = "win" | "loss" | null;

export default function Entries() {
  const { data: entries, isLoading } = useListEntries();
  const updateEntry = useUpdateEntry();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleOutcome = (id: number, outcome: EntryOutcome) => {
    updateEntry.mutate({ id, data: { outcome } }, {
      onSuccess: () => {
        toast({ title: "Status Updated", description: `Entry marked as ${outcome || 'pending'}.` });
        queryClient.invalidateQueries({ queryKey: getListEntriesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetEntryStatsQueryKey() });
      }
    });
  };

  const getOutcomeDisplay = (outcome: string | null | undefined) => {
    switch(outcome) {
      case 'win': return <Badge className="bg-primary text-primary-foreground rounded-sm font-mono text-[10px]"><Trophy className="w-3 h-3 mr-1"/> WIN</Badge>;
      case 'loss': return <Badge variant="destructive" className="rounded-sm font-mono text-[10px]"><XCircle className="w-3 h-3 mr-1"/> LOSS</Badge>;
      default: return <Badge variant="outline" className="border-border text-muted-foreground rounded-sm font-mono text-[10px]"><Clock className="w-3 h-3 mr-1"/> PENDING</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight">ENTRY_LOG</h2>
        <p className="text-sm text-muted-foreground">Track outcomes and resolve pending entries</p>
      </div>

      <Card className="bg-card border-border/50">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background border-b border-border">
              <tr>
                <th className="px-6 py-4 font-medium">DATE</th>
                <th className="px-6 py-4 font-medium">TARGET</th>
                <th className="px-6 py-4 font-medium text-right">SCORE</th>
                <th className="px-6 py-4 font-medium">STATUS</th>
                <th className="px-6 py-4 font-medium text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-24 bg-muted" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-48 bg-muted" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-8 ml-auto bg-muted" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-5 w-16 bg-muted" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-8 w-20 ml-auto bg-muted" /></td>
                  </tr>
                ))
              ) : entries?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                    NO_ENTRIES_LOGGED
                  </td>
                </tr>
              ) : (
                entries?.map((entry) => (
                  <tr key={entry.id} className="hover:bg-accent/50 transition-colors" data-testid={`row-entry-${entry.id}`}>
                    <td className="px-6 py-4 font-mono text-muted-foreground whitespace-nowrap">
                      {format(new Date(entry.enteredAt), "yyyy-MM-dd")}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-foreground line-clamp-1">{entry.contest.title}</div>
                      <div className="text-xs text-secondary mt-1">{entry.contest.sponsor}</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-primary text-right">
                      {entry.contest.score.toFixed(0)}
                    </td>
                    <td className="px-6 py-4">
                      {getOutcomeDisplay(entry.outcome)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="h-8 rounded-sm font-mono text-[10px] tracking-wider border-border" data-testid={`btn-resolve-${entry.id}`}>
                            RESOLVE
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-card border-border rounded-sm">
                          <DropdownMenuItem onClick={() => handleOutcome(entry.id, 'win')} className="text-primary focus:text-primary focus:bg-primary/10 font-mono text-xs cursor-pointer">
                            MARK WIN
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleOutcome(entry.id, 'loss')} className="text-destructive focus:text-destructive focus:bg-destructive/10 font-mono text-xs cursor-pointer">
                            MARK LOSS
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleOutcome(entry.id, null)} className="text-muted-foreground focus:bg-accent font-mono text-xs cursor-pointer">
                            RESET PENDING
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

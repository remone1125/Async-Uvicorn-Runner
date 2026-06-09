import { useEffect } from "react";
import { 
  useGetSettings, 
  useUpdateSettings,
  getGetSettingsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const settingsSchema = z.object({
  userRegion: z.string().min(1, "Region is required"),
  userEmail: z.string().email("Valid email required"),
  runIntervalMinutes: z.coerce.number().min(1).max(1440),
  localBonus: z.coerce.number().min(0).max(50),
  amoeBonus: z.coerce.number().min(0).max(50),
  lowCompetitionBonus: z.coerce.number().min(0).max(50),
  highValueBonus: z.coerce.number().min(0).max(50),
  effortPenalty: z.coerce.number().min(0).max(50),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const updateSettings = useUpdateSettings();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      userRegion: "",
      userEmail: "",
      runIntervalMinutes: 60,
      localBonus: 20,
      amoeBonus: 15,
      lowCompetitionBonus: 25,
      highValueBonus: 10,
      effortPenalty: 20,
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        userRegion: settings.userRegion,
        userEmail: settings.userEmail,
        runIntervalMinutes: settings.runIntervalMinutes,
        localBonus: settings.localBonus,
        amoeBonus: settings.amoeBonus,
        lowCompetitionBonus: settings.lowCompetitionBonus,
        highValueBonus: settings.highValueBonus,
        effortPenalty: settings.effortPenalty,
      });
    }
  }, [settings, form]);

  const onSubmit = (data: SettingsFormValues) => {
    updateSettings.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Configuration Saved", description: "Scoring parameters updated." });
        queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
      },
      onError: () => {
        toast({ title: "Save Failed", description: "Could not save settings. Please try again.", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 bg-muted" />
        <Card className="bg-card border-border/50">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-10 w-full bg-muted" />
            <Skeleton className="h-10 w-full bg-muted" />
            <Skeleton className="h-20 w-full bg-muted mt-8" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight">SYSTEM_CONFIG</h2>
        <p className="text-sm text-muted-foreground">Adjust discovery parameters and AI scoring weights</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card className="bg-card border-border/50 shadow-none">
            <CardHeader className="border-b border-border/50 bg-background/30 pb-4">
              <CardTitle className="text-sm font-bold tracking-widest text-primary uppercase">General Settings</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="userRegion"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs uppercase tracking-wider text-muted-foreground">Target Region (State/Province)</FormLabel>
                      <FormControl>
                        <Input {...field} className="bg-background border-border/50 font-mono text-sm rounded-sm focus-visible:ring-primary" data-testid="input-region" />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="userEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs uppercase tracking-wider text-muted-foreground">Primary Email</FormLabel>
                      <FormControl>
                        <Input {...field} type="email" className="bg-background border-border/50 font-mono text-sm rounded-sm focus-visible:ring-primary" data-testid="input-email" />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="runIntervalMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs uppercase tracking-wider text-muted-foreground">Discovery Interval (Minutes)</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" className="bg-background border-border/50 font-mono text-sm rounded-sm focus-visible:ring-primary" data-testid="input-interval" />
                      </FormControl>
                      <FormMessage className="text-[10px]" />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border/50 shadow-none">
            <CardHeader className="border-b border-border/50 bg-background/30 pb-4">
              <CardTitle className="text-sm font-bold tracking-widest text-primary uppercase">AI Scoring Algorithm Weights</CardTitle>
              <CardDescription className="text-xs font-mono text-muted-foreground">Adjust the impact of variables on the final target score</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-8">
              <WeightSlider form={form} name="localBonus" label="LOCAL ADVANTAGE BONUS" description="Bonus for targets restricted to your region" />
              <WeightSlider form={form} name="amoeBonus" label="AMOE BONUS" description="Bonus for Alternate Method of Entry (no purchase necessary)" />
              <WeightSlider form={form} name="lowCompetitionBonus" label="LOW COMPETITION BONUS" description="Bonus for obscure or hard-to-find targets" />
              <WeightSlider form={form} name="highValueBonus" label="HIGH VALUE BONUS" description="Bonus based on the prize estimated monetary value" />
              <WeightSlider form={form} name="effortPenalty" label="EFFORT PENALTY" description="Score reduction for targets requiring essays, photos, etc." />
            </CardContent>
            <CardFooter className="p-6 pt-0 flex justify-end">
              <Button 
                type="submit" 
                disabled={updateSettings.isPending}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold tracking-wider rounded-sm"
                data-testid="button-save-settings"
              >
                {updateSettings.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                APPLY CONFIGURATION
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}

function WeightSlider({ form, name, label, description }: { form: any, name: string, label: string, description: string }) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className="flex justify-between items-center mb-4">
            <div>
              <FormLabel className="text-xs uppercase font-bold tracking-widest text-foreground">{label}</FormLabel>
              <FormDescription className="text-[10px] font-mono text-muted-foreground mt-1">{description}</FormDescription>
            </div>
            <div className="text-primary font-black font-mono bg-primary/10 px-2 py-1 rounded-sm border border-primary/20 min-w-10 text-center">
              +{field.value}
            </div>
          </div>
          <FormControl>
            <Slider
              min={0}
              max={50}
              step={1}
              value={[field.value]}
              onValueChange={(vals) => field.onChange(vals[0])}
              className="py-2"
              data-testid={`slider-${name}`}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

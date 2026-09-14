import * as TabsPrimitive from '@rn-primitives/tabs';
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';

function Tabs({ className, ...props }: TabsPrimitive.RootProps & React.RefAttributes<TabsPrimitive.RootRef>) {
  return <TabsPrimitive.Root className={cn('flex flex-col gap-2', className)} {...props} />;
}

function TabsList({ className, ...props }: TabsPrimitive.ListProps & React.RefAttributes<TabsPrimitive.ListRef>) {
  return <TabsPrimitive.List className={cn('h-11 flex-row items-center justify-center rounded-full bg-muted p-1', className)} {...props} />;
}

function TabsTrigger({ className, ...props }: TabsPrimitive.TriggerProps & React.RefAttributes<TabsPrimitive.TriggerRef>) {
  const { value } = TabsPrimitive.useRootContext();
  const active = value === props.value;
  return (
    <TextClassContext.Provider value={cn('text-sm font-semibold', active ? 'text-primary' : 'text-muted-foreground')}>
      <TabsPrimitive.Trigger
        className={cn(
          'h-full flex-1 flex-row items-center justify-center rounded-full px-4',
          active && 'bg-background shadow-sm shadow-black/10',
          props.disabled && 'opacity-50',
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.ContentProps & React.RefAttributes<TabsPrimitive.ContentRef>) {
  return <TabsPrimitive.Content className={cn(className)} {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };

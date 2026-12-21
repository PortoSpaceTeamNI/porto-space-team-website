import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthCard({
  title,
  description,
  children,
  icon,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="gap-1.5">
        {icon && <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>}
        <CardTitle className="text-lg">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {children && <CardContent className="space-y-4">{children}</CardContent>}
    </Card>
  );
}

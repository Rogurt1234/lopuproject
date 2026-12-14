import type { ReactNode } from "react";
import type { Region } from "../../api/types";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../components/ui/tabs";
import { useI18n } from "../../i18n/I18nProvider";

/** Kõik / Eesti / Maailm: the one region choice shared by the dashboard and /uudised. */
export function RegionTabs({
  value,
  onChange,
  children,
}: {
  value: Region | undefined;
  onChange: (value: Region | undefined) => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const options: { id: Region | undefined; label: string }[] = [
    { id: undefined, label: t.news.all },
    { id: "ee", label: t.news.regionEe },
    { id: "world", label: t.news.regionWorld },
  ];
  return (
    <Tabs
      value={value ?? "all"}
      activationMode="manual"
      onValueChange={(id) =>
        onChange(options.find((option) => option.id === id)?.id)
      }
    >
      <TabsList aria-label={t.news.regionFilter}>
        {options.map((option) => (
          <TabsTrigger key={option.id ?? "all"} value={option.id ?? "all"}>
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {options.map((option) => (
        <TabsContent key={option.id ?? "all"} value={option.id ?? "all"}>
          {value === option.id && children}
        </TabsContent>
      ))}
    </Tabs>
  );
}

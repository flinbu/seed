import * as React from "react";
import * as Seed from "../src/index.js";

/* Every default render of the 12 starters worth comparing: each variant, size and state, with no recipe chosen. */
const Star = () => <svg aria-hidden="true" />;
const BUTTON_VARIANTS = ["primary", "secondary", "tertiary", "ghost", "destructive", "success", "link"] as const;
const SIZES = ["sm", "md", "lg"] as const;
const TONES = ["neutral", "accent", "error", "success", "warning", "info", "offer"] as const;

type Kit = Pick<typeof Seed, "Avatar" | "Badge" | "Button" | "Card" | "CardContent" | "CardDescription" | "CardFooter" | "CardHeader" | "CardTitle" | "Checkbox" | "Dialog" | "DialogTrigger" | "Input" | "Radio" | "RadioGroup" | "Select" | "SelectTrigger" | "Switch" | "Tabs" | "TabsContent" | "TabsList" | "TabsTrigger" | "Textarea">;
/** The matrix drawn with a given set of components: Seed's package, or the single-file sources. */
export function starterMatrix(C: Kit): Record<string, React.ReactElement> {
  const { Avatar, Badge, Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle, Checkbox, Dialog, DialogTrigger, Input, Radio, RadioGroup, Select, SelectTrigger, Switch, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } = C;
  return {
  ...Object.fromEntries(BUTTON_VARIANTS.flatMap((v) => SIZES.map((s) => [`button ${v} ${s}`, <Button variant={v} size={s}>Save</Button>]))),
  "button icon": <Button icon={<Star />} aria-label="Star" />,
  "button loading": <Button loading>Save</Button>,
  "button disabled": <Button disabled>Save</Button>,
  "button full": <Button fullWidth leftIcon={<Star />} rightIcon={<Star />}>Save</Button>,
  "button href": <Button href="/x" variant="secondary">Open</Button>,
  ...Object.fromEntries(SIZES.map((s) => [`input ${s}`, <Input size={s} placeholder="Name" />])),
  "input invalid": <Input invalid leftIcon={<Star />} />,
  "input disabled": <Input disabled rightIcon={<Star />} />,
  "textarea": <Textarea />,
  "textarea invalid": <Textarea invalid />,
  "textarea disabled": <Textarea disabled resize={false} />,
  "select": <Select><SelectTrigger placeholder="Pick one" /></Select>,
  "select invalid": <Select><SelectTrigger invalid size="sm" placeholder="Pick one" /></Select>,
  "checkbox": <Checkbox label="Yes" description="More" />,
  "checkbox checked": <Checkbox defaultChecked label="Yes" />,
  "checkbox invalid": <Checkbox invalid disabled label="Yes" />,
  "radio": <RadioGroup defaultValue="a" aria-label="Pick"><Radio value="a" label="A" /><Radio value="b" label="B" disabled /></RadioGroup>,
  "switch": <Switch label="On" />,
  "switch sm checked": <Switch size="sm" defaultChecked label="On" />,
  ...Object.fromEntries(TONES.flatMap((t) => (["soft", "solid", "outline"] as const).map((a) => [`badge ${t} ${a}`, <Badge variant={t} appearance={a}>New</Badge>]))),
  "badge dot": <Badge dot icon={<Star />}>Live</Badge>,
  "avatar": <Avatar name="Ana Ruiz" />,
  "card": <Card><CardHeader><CardTitle>Title</CardTitle><CardDescription>Text</CardDescription></CardHeader><CardContent>Body</CardContent><CardFooter>Foot</CardFooter></Card>,
  "card interactive": <Card interactive>Open</Card>,
  "tabs": <Tabs defaultValue="a"><TabsList><TabsTrigger value="a" count={3}>A</TabsTrigger><TabsTrigger value="b" icon={<Star />}>B</TabsTrigger></TabsList><TabsContent value="a">A</TabsContent></Tabs>,
  "tabs pill": <Tabs defaultValue="a"><TabsList variant="pill" fullWidth><TabsTrigger value="a">A</TabsTrigger><TabsTrigger value="b">B</TabsTrigger></TabsList></Tabs>,
  "tabs line": <Tabs defaultValue="a"><TabsList variant="line"><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>,
  "dialog trigger": <Dialog><DialogTrigger asChild><Button>Open</Button></DialogTrigger></Dialog>,
};
}
export const STARTER_MATRIX = starterMatrix(Seed);

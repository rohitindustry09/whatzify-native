import { FormSkeleton, type FormSection } from "../ui/skeletons";

/** What the AI assistant page looks like before its values arrive: its own headings and field names, with bars for the boxes. */
const ASSISTANT_SECTIONS: FormSection[] = [
  { title: "Store name in messages", fields: ["Store name"] },
  { title: "Assistant", fields: ["Name", "Tone", "Language", "Welcome message (optional)", "Reply length"] },
];

export function AssistantSkeleton() {
  return <FormSkeleton sections={ASSISTANT_SECTIONS} />;
}

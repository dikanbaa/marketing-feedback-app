import { PLATFORM_SERVICE_STATUS_OPTIONS } from "@/lib/platform-service-status"
import { PlatformDescriptionField } from "@/components/platform-description-field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MarkdownEditor } from "@/components/markdown/markdown-editor"

type PlatformFormDefaults = {
  name?: string | null
  slug?: string | null
  description?: string | null
  userGuideUrl?: string | null
  serviceStatus?: string | null
  serviceStatusTitle?: string | null
  serviceStatusMessage?: string | null
  color?: string | null
}

export function PlatformFormFields({
  defaults,
  showSlugHelp = true,
  showColorHelp = false,
}: {
  defaults?: PlatformFormDefaults
  showSlugHelp?: boolean
  showColorHelp?: boolean
}) {
  const serviceStatusValue = defaults?.serviceStatus ?? "OPERATIONAL"

  return (
    <>
      <div className="space-y-2">
        <label htmlFor="platform-name" className="text-sm font-medium">Name</label>
        <Input id="platform-name" name="name" defaultValue={defaults?.name ?? ""} placeholder="Customer Portal" required />
      </div>
      <div className="space-y-2">
        <label htmlFor="platform-slug" className="text-sm font-medium">Slug</label>
        <Input id="platform-slug" name="slug" defaultValue={defaults?.slug ?? ""} placeholder="customer-portal" required />
        {showSlugHelp ? (
          <p className="text-xs text-muted-foreground">
            Used in URLs. Must be kebab-case.
          </p>
        ) : null}
       </div>
       <PlatformDescriptionField
         defaultValue={defaults?.description ?? ""}
         placeholder="Internal portal for support and customer success."
       />
       <div className="space-y-2">
         <label htmlFor="platform-user-guide-url" className="text-sm font-medium">User guide URL (optional)</label>
         <Input
           id="platform-user-guide-url"
           name="userGuideUrl"
           type="url"
           defaultValue={defaults?.userGuideUrl ?? ""}
           placeholder="https://docs.example.com/guide.pdf"
         />
         <p className="text-xs text-muted-foreground">
           Used for the platform user guide button and redirect.
         </p>
       </div>
       <div className="space-y-2">
         <label id="platform-service-status-label" className="text-sm font-medium">Service status</label>
         <Select name="serviceStatus" defaultValue={serviceStatusValue}>
           <SelectTrigger className="w-full" aria-labelledby="platform-service-status-label">
             <SelectValue placeholder="Select status" />
           </SelectTrigger>
           <SelectContent>
             {PLATFORM_SERVICE_STATUS_OPTIONS.map((option) => (
               <SelectItem key={option.value} value={option.value}>
                 {option.label}
               </SelectItem>
             ))}
           </SelectContent>
         </Select>
         <p className="text-xs text-muted-foreground">
           Displays at the top of the platform page when not operational.
         </p>
       </div>
       <div className="space-y-2">
         <label htmlFor="platform-service-status-title" className="text-sm font-medium">Status title (optional)</label>
         <Input
           id="platform-service-status-title"
           name="serviceStatusTitle"
           defaultValue={defaults?.serviceStatusTitle ?? ""}
           placeholder="Investigating login errors"
         />
         <p className="text-xs text-muted-foreground">
           Shown above the status message.
         </p>
       </div>
       <MarkdownEditor
         name="serviceStatusMessage"
         label="Status message (optional)"
         defaultValue={defaults?.serviceStatusMessage ?? ""}
         placeholder="We are investigating elevated error rates."
         rows={4}
         description="Shown below the status title in the banner. Supports Markdown."
         previewClassName="prose-a:text-primary prose-p:leading-relaxed"
       />
       <div className="space-y-2">
         <label htmlFor="platform-color" className="text-sm font-medium">Color (optional)</label>
         <Input id="platform-color" name="color" defaultValue={defaults?.color ?? ""} placeholder="#22c55e" />
         {showColorHelp ? (
           <p className="text-xs text-muted-foreground">
             Hex color for small accent dot.
           </p>
         ) : null}
      </div>
    </>
  )
}

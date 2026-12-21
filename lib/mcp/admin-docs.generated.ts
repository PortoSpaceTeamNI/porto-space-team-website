// GERADO: assinaturas e schemas (zod) das ações do admin, para o Claude saber que argumentos passar.
export const ADMIN_DOCS: Record<string, { signature: string; schemas: string; permission: string; confirm: boolean }> = {
 "setChoiceStatus": {
  "signature": "setChoiceStatus(input: { applicationId: string; departmentId: string; status: z.infer<typeof statusSchema>; notify: boolean; })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": false
 },
 "saveNotes": {
  "signature": "saveNotes(input: { applicationId: string; notes: string })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": false
 },
 "archiveApplications": {
  "signature": "archiveApplications(input: { ids: string[]; archived: boolean })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": false
 },
 "archiveCycle": {
  "signature": "archiveCycle(input: { cycleId: string })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": true
 },
 "deleteApplication": {
  "signature": "deleteApplication(input: { applicationId: string; notify: boolean })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:delete",
  "confirm": true
 },
 "createCycle": {
  "signature": "createCycle(input: { name: string; active: boolean })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": false
 },
 "setActiveCycle": {
  "signature": "setActiveCycle(input: { cycleId: string })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": false
 },
 "renameCycle": {
  "signature": "renameCycle(input: { cycleId: string; name: string })",
  "schemas": "const uuid = z.uuid();\nconst statusSchema = z.enum([\"new\", \"reviewing\", \"interview\", \"accepted\", \"rejected\"]);",
  "permission": "applications:write",
  "confirm": false
 },
 "saveCompetition": {
  "signature": "saveCompetition(data: CompetitionInput)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  description: loc,\n  location: optUrl,\n  startsAt: z.string().datetime(\"Data de início inválida\"),\n  endsAt: z.string().datetime().nullable().optional(),\n  countdownAt: z.string().datetime().nullable().optional(),\n  url: optUrl,\n  coverUrl: optUrl,\n  featured: z.boolean(),\n  visible: z.boolean(),\n});",
  "permission": "competitions:write",
  "confirm": false
 },
 "deleteCompetition": {
  "signature": "deleteCompetition(id: string)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  description: loc,\n  location: optUrl,\n  startsAt: z.string().datetime(\"Data de início inválida\"),\n  endsAt: z.string().datetime().nullable().optional(),\n  countdownAt: z.string().datetime().nullable().optional(),\n  url: optUrl,\n  coverUrl: optUrl,\n  featured: z.boolean(),\n  visible: z.boolean(),\n});",
  "permission": "competitions:write",
  "confirm": true
 },
 "archiveCompetition": {
  "signature": "archiveCompetition(id: string, archived: boolean)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  description: loc,\n  location: optUrl,\n  startsAt: z.string().datetime(\"Data de início inválida\"),\n  endsAt: z.string().datetime().nullable().optional(),\n  countdownAt: z.string().datetime().nullable().optional(),\n  url: optUrl,\n  coverUrl: optUrl,\n  featured: z.boolean(),\n  visible: z.boolean(),\n});",
  "permission": "competitions:write",
  "confirm": false
 },
 "setContactStatus": {
  "signature": "setContactStatus(input: { ids: string[]; status: \"new\" | \"read\" | \"replied\" })",
  "schemas": "const ids = z.array(z.uuid()).min(1).max(200);",
  "permission": "contacts:write",
  "confirm": false
 },
 "archiveContacts": {
  "signature": "archiveContacts(input: { ids: string[]; archived: boolean })",
  "schemas": "const ids = z.array(z.uuid()).min(1).max(200);",
  "permission": "contacts:write",
  "confirm": false
 },
 "deleteContacts": {
  "signature": "deleteContacts(input: { ids: string[] })",
  "schemas": "const ids = z.array(z.uuid()).min(1).max(200);",
  "permission": "contacts:write",
  "confirm": true
 },
 "saveContent": {
  "signature": "saveContent(data: ContentInput)",
  "schemas": "const input = z.object({\n  page: z.string().min(1).max(40),\n  values: z.record(z.string(), z.object({ pt: z.string().max(8000), en: z.string().max(8000) })),\n});\nconst url = z.string().trim().url().max(500).refine((u) => /^https?:\\/\\//.test(u), \"Ligação inválida\");\nconst blob = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst brand = z.object({\n  logo: blob.nullable(),\n  aboutPhoto: blob.nullable(),\n  email: z.string().trim().toLowerCase().email(\"Email inválido\").max(120),\n  instagram: url,\n  facebook: url,\n  linkedin: url,\n  maps: url,\n});",
  "permission": "content:write",
  "confirm": false
 },
 "saveBrand": {
  "signature": "saveBrand(data: BrandInput)",
  "schemas": "const input = z.object({\n  page: z.string().min(1).max(40),\n  values: z.record(z.string(), z.object({ pt: z.string().max(8000), en: z.string().max(8000) })),\n});\nconst url = z.string().trim().url().max(500).refine((u) => /^https?:\\/\\//.test(u), \"Ligação inválida\");\nconst blob = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst brand = z.object({\n  logo: blob.nullable(),\n  aboutPhoto: blob.nullable(),\n  email: z.string().trim().toLowerCase().email(\"Email inválido\").max(120),\n  instagram: url,\n  facebook: url,\n  linkedin: url,\n  maps: url,\n});",
  "permission": "content:write",
  "confirm": false
 },
 "saveDepartment": {
  "signature": "saveDepartment(data: DepartmentInput)",
  "schemas": "const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\");\nconst input = z.object({\n  id: idSchema.optional(),\n  slug: slugSchema,\n  code: z.string().trim().min(1, \"Indica o código\").max(8).transform((v) => v.toUpperCase()),\n  name: loc,\n  description: loc,\n  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),\n  open: z.boolean(),\n  visible: z.boolean(),\n});\nconst applyTexts = z.object({\n  id: idSchema,\n  description: locOpt.optional(),\n  requirements: z.array(locOpt).max(12),\n});",
  "permission": "departments:write",
  "confirm": false
 },
 "setDepartmentFlag": {
  "signature": "setDepartmentFlag(id: string, flag: \"open\" | \"visible\", value: boolean)",
  "schemas": "const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\");\nconst input = z.object({\n  id: idSchema.optional(),\n  slug: slugSchema,\n  code: z.string().trim().min(1, \"Indica o código\").max(8).transform((v) => v.toUpperCase()),\n  name: loc,\n  description: loc,\n  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),\n  open: z.boolean(),\n  visible: z.boolean(),\n});\nconst applyTexts = z.object({\n  id: idSchema,\n  description: locOpt.optional(),\n  requirements: z.array(locOpt).max(12),\n});",
  "permission": "departments:write",
  "confirm": false
 },
 "moveDepartment": {
  "signature": "moveDepartment(id: string, dir: \"up\" | \"down\")",
  "schemas": "const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\");\nconst input = z.object({\n  id: idSchema.optional(),\n  slug: slugSchema,\n  code: z.string().trim().min(1, \"Indica o código\").max(8).transform((v) => v.toUpperCase()),\n  name: loc,\n  description: loc,\n  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),\n  open: z.boolean(),\n  visible: z.boolean(),\n});\nconst applyTexts = z.object({\n  id: idSchema,\n  description: locOpt.optional(),\n  requirements: z.array(locOpt).max(12),\n});",
  "permission": "departments:write",
  "confirm": false
 },
 "deleteDepartment": {
  "signature": "deleteDepartment(id: string)",
  "schemas": "const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\");\nconst input = z.object({\n  id: idSchema.optional(),\n  slug: slugSchema,\n  code: z.string().trim().min(1, \"Indica o código\").max(8).transform((v) => v.toUpperCase()),\n  name: loc,\n  description: loc,\n  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),\n  open: z.boolean(),\n  visible: z.boolean(),\n});\nconst applyTexts = z.object({\n  id: idSchema,\n  description: locOpt.optional(),\n  requirements: z.array(locOpt).max(12),\n});",
  "permission": "departments:write",
  "confirm": true
 },
 "saveApplyTexts": {
  "signature": "saveApplyTexts(data: ApplyTextsInput)",
  "schemas": "const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\");\nconst input = z.object({\n  id: idSchema.optional(),\n  slug: slugSchema,\n  code: z.string().trim().min(1, \"Indica o código\").max(8).transform((v) => v.toUpperCase()),\n  name: loc,\n  description: loc,\n  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),\n  open: z.boolean(),\n  visible: z.boolean(),\n});\nconst applyTexts = z.object({\n  id: idSchema,\n  description: locOpt.optional(),\n  requirements: z.array(locOpt).max(12),\n});",
  "permission": "applications:write",
  "confirm": false
 },
 "setDepartmentVacancies": {
  "signature": "setDepartmentVacancies(input: { id: string; open: boolean })",
  "schemas": "const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\");\nconst input = z.object({\n  id: idSchema.optional(),\n  slug: slugSchema,\n  code: z.string().trim().min(1, \"Indica o código\").max(8).transform((v) => v.toUpperCase()),\n  name: loc,\n  description: loc,\n  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),\n  open: z.boolean(),\n  visible: z.boolean(),\n});\nconst applyTexts = z.object({\n  id: idSchema,\n  description: locOpt.optional(),\n  requirements: z.array(locOpt).max(12),\n});",
  "permission": "applications:write",
  "confirm": false
 },
 "resendEmail": {
  "signature": "resendEmail(input: { logId: string })",
  "schemas": "",
  "permission": "emails:read",
  "confirm": false
 },
 "saveEvent": {
  "signature": "saveEvent(data: EventInput)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  title: loc,\n  description: loc,\n  location: optUrl,\n  startsAt: z.string().datetime(\"Data de início inválida\"),\n  endsAt: z.string().datetime().nullable().optional(),\n  countdownAt: z.string().datetime().nullable().optional(),\n  url: optUrl,\n  coverUrl: optUrl,\n  visible: z.boolean(),\n});",
  "permission": "events:write",
  "confirm": false
 },
 "deleteEvent": {
  "signature": "deleteEvent(id: string)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  title: loc,\n  description: loc,\n  location: optUrl,\n  startsAt: z.string().datetime(\"Data de início inválida\"),\n  endsAt: z.string().datetime().nullable().optional(),\n  countdownAt: z.string().datetime().nullable().optional(),\n  url: optUrl,\n  coverUrl: optUrl,\n  visible: z.boolean(),\n});",
  "permission": "events:write",
  "confirm": true
 },
 "archiveEvent": {
  "signature": "archiveEvent(id: string, archived: boolean)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  title: loc,\n  description: loc,\n  location: optUrl,\n  startsAt: z.string().datetime(\"Data de início inválida\"),\n  endsAt: z.string().datetime().nullable().optional(),\n  countdownAt: z.string().datetime().nullable().optional(),\n  url: optUrl,\n  coverUrl: optUrl,\n  visible: z.boolean(),\n});",
  "permission": "events:write",
  "confirm": false
 },
 "deleteFile": {
  "signature": "deleteFile(url: string)",
  "schemas": "",
  "permission": "files:manage",
  "confirm": true
 },
 "saveFormField": {
  "signature": "saveFormField(data: FormFieldInput)",
  "schemas": "const optionSchema = z.object({\n  value: z.string(),\n  label: z.object({ pt: z.string(), en: z.string() }),\n});\nconst input = z.object({\n  id: idSchema.optional(),\n  key: z.string().trim().optional(),\n  type: z.string().refine((t) => t in FIELD_TYPES, \"Tipo de campo inválido\"),\n  label: loc,\n  help: optLoc,\n  placeholder: optLoc,\n  required: z.boolean(),\n  options: z.array(optionSchema).nullable().optional(),\n  fileKind: z.enum([\"doc\", \"pdf\", \"image\"]).nullable().optional(),\n  maxMb: z.number().nullable().optional(),\n});\nconst reorderIds = z.array(idSchema).max(200).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");",
  "permission": "form:manage",
  "confirm": false
 },
 "setFormFieldFlag": {
  "signature": "setFormFieldFlag(id: string, flag: \"enabled\" | \"required\", value: boolean)",
  "schemas": "const optionSchema = z.object({\n  value: z.string(),\n  label: z.object({ pt: z.string(), en: z.string() }),\n});\nconst input = z.object({\n  id: idSchema.optional(),\n  key: z.string().trim().optional(),\n  type: z.string().refine((t) => t in FIELD_TYPES, \"Tipo de campo inválido\"),\n  label: loc,\n  help: optLoc,\n  placeholder: optLoc,\n  required: z.boolean(),\n  options: z.array(optionSchema).nullable().optional(),\n  fileKind: z.enum([\"doc\", \"pdf\", \"image\"]).nullable().optional(),\n  maxMb: z.number().nullable().optional(),\n});\nconst reorderIds = z.array(idSchema).max(200).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");",
  "permission": "form:manage",
  "confirm": false
 },
 "reorderFormFields": {
  "signature": "reorderFormFields(ids: string[])",
  "schemas": "const optionSchema = z.object({\n  value: z.string(),\n  label: z.object({ pt: z.string(), en: z.string() }),\n});\nconst input = z.object({\n  id: idSchema.optional(),\n  key: z.string().trim().optional(),\n  type: z.string().refine((t) => t in FIELD_TYPES, \"Tipo de campo inválido\"),\n  label: loc,\n  help: optLoc,\n  placeholder: optLoc,\n  required: z.boolean(),\n  options: z.array(optionSchema).nullable().optional(),\n  fileKind: z.enum([\"doc\", \"pdf\", \"image\"]).nullable().optional(),\n  maxMb: z.number().nullable().optional(),\n});\nconst reorderIds = z.array(idSchema).max(200).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");",
  "permission": "form:manage",
  "confirm": false
 },
 "deleteFormField": {
  "signature": "deleteFormField(id: string)",
  "schemas": "const optionSchema = z.object({\n  value: z.string(),\n  label: z.object({ pt: z.string(), en: z.string() }),\n});\nconst input = z.object({\n  id: idSchema.optional(),\n  key: z.string().trim().optional(),\n  type: z.string().refine((t) => t in FIELD_TYPES, \"Tipo de campo inválido\"),\n  label: loc,\n  help: optLoc,\n  placeholder: optLoc,\n  required: z.boolean(),\n  options: z.array(optionSchema).nullable().optional(),\n  fileKind: z.enum([\"doc\", \"pdf\", \"image\"]).nullable().optional(),\n  maxMb: z.number().nullable().optional(),\n});\nconst reorderIds = z.array(idSchema).max(200).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");",
  "permission": "form:manage",
  "confirm": true
 },
 "createSlot": {
  "signature": "createSlot(input: { departmentId: string; day: string; time: string; durationMin: number; })",
  "schemas": "const uuid = z.uuid();\nconst day = z.string().refine(isDay, \"Data inválida\");\nconst time = z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/);\nconst durationMin = z.number().int().min(10).max(240);",
  "permission": "interviews:manage",
  "confirm": false
 },
 "createSlotsBulk": {
  "signature": "createSlotsBulk(input: { departmentId: string; from: string; to: string; windowStart: string; windowEnd: string; durationMin: number; gapMin: number; weekdays: number[]; })",
  "schemas": "const uuid = z.uuid();\nconst day = z.string().refine(isDay, \"Data inválida\");\nconst time = z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/);\nconst durationMin = z.number().int().min(10).max(240);",
  "permission": "interviews:manage",
  "confirm": false
 },
 "copyWeek": {
  "signature": "copyWeek(input: { departmentId: string; fromWeek: string; toWeek: string })",
  "schemas": "const uuid = z.uuid();\nconst day = z.string().refine(isDay, \"Data inválida\");\nconst time = z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/);\nconst durationMin = z.number().int().min(10).max(240);",
  "permission": "interviews:manage",
  "confirm": false
 },
 "deleteSlots": {
  "signature": "deleteSlots(input: { ids: string[] })",
  "schemas": "const uuid = z.uuid();\nconst day = z.string().refine(isDay, \"Data inválida\");\nconst time = z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/);\nconst durationMin = z.number().int().min(10).max(240);",
  "permission": "interviews:manage",
  "confirm": true
 },
 "releaseBooking": {
  "signature": "releaseBooking(input: { slotId: string; notify: boolean })",
  "schemas": "const uuid = z.uuid();\nconst day = z.string().refine(isDay, \"Data inválida\");\nconst time = z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/);\nconst durationMin = z.number().int().min(10).max(240);",
  "permission": "interviews:manage",
  "confirm": false
 },
 "addInterviewNote": {
  "signature": "addInterviewNote(input: { slotId: string; text: string })",
  "schemas": "const uuid = z.uuid();\nconst day = z.string().refine(isDay, \"Data inválida\");\nconst time = z.string().regex(/^([01]\\d|2[0-3]):[0-5]\\d$/);\nconst durationMin = z.number().int().min(10).max(240);",
  "permission": "applications:write",
  "confirm": false
 },
 "inviteInventoryUser": {
  "signature": "inviteInventoryUser(input: { email: string })",
  "schemas": "",
  "permission": "inventory:access",
  "confirm": false
 },
 "resendInventoryInvite": {
  "signature": "resendInventoryInvite(input: { id: string })",
  "schemas": "",
  "permission": "inventory:access",
  "confirm": false
 },
 "revokeInventoryInvite": {
  "signature": "revokeInventoryInvite(input: { id: string })",
  "schemas": "",
  "permission": "inventory:access",
  "confirm": true
 },
 "removeInventoryUser": {
  "signature": "removeInventoryUser(input: { userId: string })",
  "schemas": "",
  "permission": "inventory:access",
  "confirm": true
 },
 "removeSubscriber": {
  "signature": "removeSubscriber(id: string)",
  "schemas": "const issue = z.object({\n  title: loc,\n  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)\n  pdfUrl: z\n    .string()\n    .url(\"PDF em falta\")\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"PDF inválido: carrega o ficheiro pelo painel\"),\n});\nconst addInput = z.object({ text: z.string().max(200_000), locale: z.enum([\"pt\", \"en\"]) });\nconst EMAIL = z.string().email().max(200);",
  "permission": "newsletter:manage",
  "confirm": true
 },
 "createIssue": {
  "signature": "createIssue(data: z.input<typeof issue>)",
  "schemas": "const issue = z.object({\n  title: loc,\n  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)\n  pdfUrl: z\n    .string()\n    .url(\"PDF em falta\")\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"PDF inválido: carrega o ficheiro pelo painel\"),\n});\nconst addInput = z.object({ text: z.string().max(200_000), locale: z.enum([\"pt\", \"en\"]) });\nconst EMAIL = z.string().email().max(200);",
  "permission": "newsletter:manage",
  "confirm": false
 },
 "deleteIssue": {
  "signature": "deleteIssue(id: string)",
  "schemas": "const issue = z.object({\n  title: loc,\n  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)\n  pdfUrl: z\n    .string()\n    .url(\"PDF em falta\")\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"PDF inválido: carrega o ficheiro pelo painel\"),\n});\nconst addInput = z.object({ text: z.string().max(200_000), locale: z.enum([\"pt\", \"en\"]) });\nconst EMAIL = z.string().email().max(200);",
  "permission": "newsletter:manage",
  "confirm": true
 },
 "sendIssueChunk": {
  "signature": "sendIssueChunk(issueId: string, cursor: number)",
  "schemas": "const issue = z.object({\n  title: loc,\n  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)\n  pdfUrl: z\n    .string()\n    .url(\"PDF em falta\")\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"PDF inválido: carrega o ficheiro pelo painel\"),\n});\nconst addInput = z.object({ text: z.string().max(200_000), locale: z.enum([\"pt\", \"en\"]) });\nconst EMAIL = z.string().email().max(200);",
  "permission": "newsletter:manage",
  "confirm": true
 },
 "addSubscribers": {
  "signature": "addSubscribers(data: z.input<typeof addInput>)",
  "schemas": "const issue = z.object({\n  title: loc,\n  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)\n  pdfUrl: z\n    .string()\n    .url(\"PDF em falta\")\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"PDF inválido: carrega o ficheiro pelo painel\"),\n});\nconst addInput = z.object({ text: z.string().max(200_000), locale: z.enum([\"pt\", \"en\"]) });\nconst EMAIL = z.string().email().max(200);",
  "permission": "newsletter:manage",
  "confirm": false
 },
 "saveNotifications": {
  "signature": "saveNotifications(input: NotificationsInput)",
  "schemas": "const address = z.object({\n  id: z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/, \"Identificador inválido\"),\n  label: z.string().trim().min(1, \"Dá um nome a cada caixa\").max(60),\n  email: z.string().trim().toLowerCase().email(\"Email inválido\").max(120),\n});\nconst schemaIn = z.object({\n  addresses: z.array(address).min(1, \"Tem de existir pelo menos uma caixa\").max(40),\n  routes: z.record(z.string(), z.array(z.string())),\n  departments: z.record(z.string(), z.array(z.string())),\n});",
  "permission": "notifications:manage",
  "confirm": false
 },
 "sendTestNotifications": {
  "signature": "sendTestNotifications()",
  "schemas": "const address = z.object({\n  id: z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/, \"Identificador inválido\"),\n  label: z.string().trim().min(1, \"Dá um nome a cada caixa\").max(60),\n  email: z.string().trim().toLowerCase().email(\"Email inválido\").max(120),\n});\nconst schemaIn = z.object({\n  addresses: z.array(address).min(1, \"Tem de existir pelo menos uma caixa\").max(40),\n  routes: z.record(z.string(), z.array(z.string())),\n  departments: z.record(z.string(), z.array(z.string())),\n});",
  "permission": "notifications:manage",
  "confirm": false
 },
 "saveCompany": {
  "signature": "saveCompany(data: CompanyInput)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "setCompanyStage": {
  "signature": "setCompanyStage(id: string, stage: string)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "archiveCompany": {
  "signature": "archiveCompany(id: string, archived: boolean)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "deleteCompany": {
  "signature": "deleteCompany(id: string)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": true
 },
 "importCompanies": {
  "signature": "importCompanies(rows: CompanyImportRow[])",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": true
 },
 "saveCommunication": {
  "signature": "saveCommunication(data: CommInput)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "deleteCommunication": {
  "signature": "deleteCommunication(id: string)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": true
 },
 "saveTask": {
  "signature": "saveTask(data: TaskInput)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "setTaskDone": {
  "signature": "setTaskDone(id: string, done: boolean)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "deleteTask": {
  "signature": "deleteTask(id: string)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": true
 },
 "saveNeed": {
  "signature": "saveNeed(data: NeedInput)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": false
 },
 "deleteNeed": {
  "signature": "deleteNeed(id: string)",
  "schemas": "const dayStr = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v, ctx) => {\n    if (!v) return null;\n    const d = /^\\d{4}-\\d{2}-\\d{2}$/.test(v) ? lisbonToDate(v, \"12:00\") : null;\n    if (!d || Number.isNaN(d.getTime())) {\n      ctx.addIssue({ code: \"custom\", message: \"Data inválida\" });\n      return z.NEVER;\n    }\n    return d;\n  });\nconst email = z\n  .string()\n  .trim()\n  .nullish()\n  .transform((v) => (v ? v : null))\n  .refine((v) => v === null || z.string().email().safeParse(v).success, \"Email inválido\");\nconst website = text(300).transform((v) => (v && !/^https?:\\/\\//i.test(v) ? `https://${v}` : v));\n\nconst STAGES = [\"prospect\", \"contacted\", \"negotiating\", \"confirmed\", \"declined\", \"inactive\"] as const;\nconst KINDS = [\"company\", \"institute\", \"association\"] as const;\n\n/* ---------------------------- Empresas ---------------------------- */\n\nconst companyInput = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\").max(160),\n  kind: z.enum(KINDS),\n  sector: text(120),\n  website,\n  contactName: text(160),\n  contactEmail: email,\n  contactPhone: text(40),\n  stage: z.enum(STAGES),\n  ownerId: z.string().min(1).nullish().transform((v) => v ?? null),\n  nextStep: text(300),\n  nextStepAt: dayStr,\n  valueEuros: z.number().min(0).max(100_000_000).nullish().transform((v) => (v == null ? null : Math.round(v * 100))),\n  season: text(20),\n  notes: text(4000),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(160),\n  kind: z.string().trim().max(60),\n  sector: z.string().trim().max(120),\n  website: z.string().trim().max(300),\n  contactName: z.string().trim().max(160),\n  contactEmail: z.string().trim().max(200),\n  contactPhone: z.string().trim().max(40),\n  stage: z.string().trim().max(60),\n  ownerEmail: z.string().trim().max(200),\n  value: z.string().trim().max(40),\n  season: z.string().trim().max(20),\n  notes: z.string().trim().max(4000),\n});\nconst commInput = z.object({\n  id: idSchema.optional(),\n  companyId: idSchema,\n  channel: z.enum([\"email\", \"phone\", \"whatsapp\", \"meeting\", \"other\"]),\n  direction: z.enum([\"out\", \"in\"]),\n  summary: z.string().trim().min(1, \"Escreve um resumo\").max(4000),\n  onBehalfOf: text(120),\n  /** \"YYYY-MM-DDTHH:mm\" em hora de Lisboa */\n  occurredAt: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/, \"Data inválida\"),\n});\nconst taskInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica a tarefa\").max(300),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n  assigneeId: z.string().min(1).nullish().transform((v) => v ?? null),\n  dueAt: dayStr,\n});\nconst needInput = z.object({\n  id: idSchema.optional(),\n  title: z.string().trim().min(1, \"Indica o título\").max(200),\n  description: text(2000),\n  area: text(120),\n  priority: z.enum([\"low\", \"medium\", \"high\"]),\n  status: z.enum([\"open\", \"in_progress\", \"covered\"]),\n  companyId: idSchema.nullish().transform((v) => v ?? null),\n});",
  "permission": "partnerships:write",
  "confirm": true
 },
 "saveProject": {
  "signature": "saveProject(data: ProjectInput)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\"),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  tagline: loc,\n  description: loc,\n  coverUrl: optUrl,\n  logoUrl: optUrl,\n  stats: z.array(z.object({ value: z.string().trim().min(1, \"Estatística sem valor\"), label: loc })),\n  gallery: z.array(z.object({ url: z.string().trim().min(1, \"Item da galeria sem URL\"), type: z.enum([\"image\", \"video\"]), alt: locOpt, caption: locOpt.optional(), subcaption: locOpt.optional() })),\n  visible: z.boolean(),\n});\nconst blobUrl = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst sectionsInput = z.object({\n  slug: z.string().min(1).max(80),\n  hero: z.object({ url: blobUrl, alt: locOpt }).nullable(),\n  teams: z\n    .array(z.object({ name: loc, text: loc, bullets: z.array(loc).max(20), images: z.array(blobUrl).max(12) }))\n    .max(30),\n  upcoming: z.object({ title: loc, eyebrow: locOpt, body: loc, image: blobUrl.nullable(), alt: locOpt }).nullable(),\n});",
  "permission": "projects:write",
  "confirm": false
 },
 "moveProject": {
  "signature": "moveProject(id: string, dir: \"up\" | \"down\")",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\"),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  tagline: loc,\n  description: loc,\n  coverUrl: optUrl,\n  logoUrl: optUrl,\n  stats: z.array(z.object({ value: z.string().trim().min(1, \"Estatística sem valor\"), label: loc })),\n  gallery: z.array(z.object({ url: z.string().trim().min(1, \"Item da galeria sem URL\"), type: z.enum([\"image\", \"video\"]), alt: locOpt, caption: locOpt.optional(), subcaption: locOpt.optional() })),\n  visible: z.boolean(),\n});\nconst blobUrl = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst sectionsInput = z.object({\n  slug: z.string().min(1).max(80),\n  hero: z.object({ url: blobUrl, alt: locOpt }).nullable(),\n  teams: z\n    .array(z.object({ name: loc, text: loc, bullets: z.array(loc).max(20), images: z.array(blobUrl).max(12) }))\n    .max(30),\n  upcoming: z.object({ title: loc, eyebrow: locOpt, body: loc, image: blobUrl.nullable(), alt: locOpt }).nullable(),\n});",
  "permission": "projects:write",
  "confirm": false
 },
 "setProjectVisible": {
  "signature": "setProjectVisible(id: string, visible: boolean)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\"),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  tagline: loc,\n  description: loc,\n  coverUrl: optUrl,\n  logoUrl: optUrl,\n  stats: z.array(z.object({ value: z.string().trim().min(1, \"Estatística sem valor\"), label: loc })),\n  gallery: z.array(z.object({ url: z.string().trim().min(1, \"Item da galeria sem URL\"), type: z.enum([\"image\", \"video\"]), alt: locOpt, caption: locOpt.optional(), subcaption: locOpt.optional() })),\n  visible: z.boolean(),\n});\nconst blobUrl = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst sectionsInput = z.object({\n  slug: z.string().min(1).max(80),\n  hero: z.object({ url: blobUrl, alt: locOpt }).nullable(),\n  teams: z\n    .array(z.object({ name: loc, text: loc, bullets: z.array(loc).max(20), images: z.array(blobUrl).max(12) }))\n    .max(30),\n  upcoming: z.object({ title: loc, eyebrow: locOpt, body: loc, image: blobUrl.nullable(), alt: locOpt }).nullable(),\n});",
  "permission": "projects:write",
  "confirm": false
 },
 "deleteProject": {
  "signature": "deleteProject(id: string)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\"),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  tagline: loc,\n  description: loc,\n  coverUrl: optUrl,\n  logoUrl: optUrl,\n  stats: z.array(z.object({ value: z.string().trim().min(1, \"Estatística sem valor\"), label: loc })),\n  gallery: z.array(z.object({ url: z.string().trim().min(1, \"Item da galeria sem URL\"), type: z.enum([\"image\", \"video\"]), alt: locOpt, caption: locOpt.optional(), subcaption: locOpt.optional() })),\n  visible: z.boolean(),\n});\nconst blobUrl = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst sectionsInput = z.object({\n  slug: z.string().min(1).max(80),\n  hero: z.object({ url: blobUrl, alt: locOpt }).nullable(),\n  teams: z\n    .array(z.object({ name: loc, text: loc, bullets: z.array(loc).max(20), images: z.array(blobUrl).max(12) }))\n    .max(30),\n  upcoming: z.object({ title: loc, eyebrow: locOpt, body: loc, image: blobUrl.nullable(), alt: locOpt }).nullable(),\n});",
  "permission": "projects:write",
  "confirm": true
 },
 "saveProjectSections": {
  "signature": "saveProjectSections(data: SectionsInput)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, \"Slug inválido (minúsculas, números e hífenes)\"),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  tagline: loc,\n  description: loc,\n  coverUrl: optUrl,\n  logoUrl: optUrl,\n  stats: z.array(z.object({ value: z.string().trim().min(1, \"Estatística sem valor\"), label: loc })),\n  gallery: z.array(z.object({ url: z.string().trim().min(1, \"Item da galeria sem URL\"), type: z.enum([\"image\", \"video\"]), alt: locOpt, caption: locOpt.optional(), subcaption: locOpt.optional() })),\n  visible: z.boolean(),\n});\nconst blobUrl = z\n  .string()\n  .url()\n  .refine((u) => {\n    try {\n      const x = new URL(u);\n      return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n    } catch {\n      return false;\n    }\n  }, \"Imagem inválida: carrega-a pelo painel\");\nconst sectionsInput = z.object({\n  slug: z.string().min(1).max(80),\n  hero: z.object({ url: blobUrl, alt: locOpt }).nullable(),\n  teams: z\n    .array(z.object({ name: loc, text: loc, bullets: z.array(loc).max(20), images: z.array(blobUrl).max(12) }))\n    .max(30),\n  upcoming: z.object({ title: loc, eyebrow: locOpt, body: loc, image: blobUrl.nullable(), alt: locOpt }).nullable(),\n});",
  "permission": "projects:write",
  "confirm": false
 },
 "saveStats": {
  "signature": "saveStats(data: StatsInput)",
  "schemas": "const stats = z.object({\n  founded: z.number().int().min(1900).max(2100),\n  members: z.number().int().min(0).max(10000),\n  projects: z.number().int().min(0).max(1000),\n});\nconst home = z.object({\n  heroImage: z\n    .string()\n    .url()\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"Imagem inválida: carrega-a pelo painel\")\n    .nullable(),\n  heroBadge: z.object({ pt: z.string().trim().max(60), en: z.string().trim().max(60) }).nullable(),\n});",
  "permission": "content:write",
  "confirm": false
 },
 "setRecruitmentOpen": {
  "signature": "setRecruitmentOpen(open: boolean)",
  "schemas": "const stats = z.object({\n  founded: z.number().int().min(1900).max(2100),\n  members: z.number().int().min(0).max(10000),\n  projects: z.number().int().min(0).max(1000),\n});\nconst home = z.object({\n  heroImage: z\n    .string()\n    .url()\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"Imagem inválida: carrega-a pelo painel\")\n    .nullable(),\n  heroBadge: z.object({ pt: z.string().trim().max(60), en: z.string().trim().max(60) }).nullable(),\n});",
  "permission": "applications:write",
  "confirm": false
 },
 "saveHomeSettings": {
  "signature": "saveHomeSettings(data: HomeInput)",
  "schemas": "const stats = z.object({\n  founded: z.number().int().min(1900).max(2100),\n  members: z.number().int().min(0).max(10000),\n  projects: z.number().int().min(0).max(1000),\n});\nconst home = z.object({\n  heroImage: z\n    .string()\n    .url()\n    .refine((u) => {\n      try {\n        const x = new URL(u);\n        return x.protocol === \"https:\" && x.hostname.endsWith(\".public.blob.vercel-storage.com\");\n      } catch {\n        return false;\n      }\n    }, \"Imagem inválida: carrega-a pelo painel\")\n    .nullable(),\n  heroBadge: z.object({ pt: z.string().trim().max(60), en: z.string().trim().max(60) }).nullable(),\n});",
  "permission": "content:write",
  "confirm": false
 },
 "saveSponsorCategory": {
  "signature": "saveSponsorCategory(data: SponsorCategoryInput)",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "moveSponsorCategory": {
  "signature": "moveSponsorCategory(id: string, dir: \"up\" | \"down\")",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "deleteSponsorCategory": {
  "signature": "deleteSponsorCategory(id: string)",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": true
 },
 "saveSponsor": {
  "signature": "saveSponsor(data: SponsorInput)",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "moveSponsor": {
  "signature": "moveSponsor(id: string, dir: \"up\" | \"down\")",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "deleteSponsor": {
  "signature": "deleteSponsor(id: string)",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": true
 },
 "createRecommendedCategories": {
  "signature": "createRecommendedCategories()",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "reorderSponsorCategories": {
  "signature": "reorderSponsorCategories(ids: string[])",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "reorderSponsors": {
  "signature": "reorderSponsors(categoryId: string, ids: string[])",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "setSponsorFlags": {
  "signature": "setSponsorFlags(id: string, data: { visible?: boolean; showOnHome?: boolean })",
  "schemas": "const category = z.object({\n  id: idSchema.optional(),\n  name: loc,\n  tier: z.number().int().min(1).max(4, \"O tamanho vai de 1 a 4\"),\n});\nconst sponsor = z.object({\n  id: idSchema.optional(),\n  categoryId: idSchema,\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  url: optUrl.refine((u) => u === null || /^https?:\\/\\/[^\\s]+\\.[^\\s]+$/i.test(u), \"O link tem de começar por http:// ou https://\"),\n  logoLight: z.string().min(1, \"Carrega o logótipo\"),\n  logoDark: optUrl,\n  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),\n  visible: z.boolean(),\n  showOnHome: z.boolean().default(false),\n});\nconst reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, \"Lista com itens repetidos\");\nconst flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });",
  "permission": "sponsors:write",
  "confirm": false
 },
 "saveTeamMember": {
  "signature": "saveTeamMember(data: TeamInput)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": false
 },
 "moveTeamMember": {
  "signature": "moveTeamMember(id: string, dir: \"up\" | \"down\")",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": false
 },
 "reorderTeam": {
  "signature": "reorderTeam(ids: string[])",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": false
 },
 "setTeamVisibility": {
  "signature": "setTeamVisibility(ids: string[], visible: boolean)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": false
 },
 "deleteTeamMember": {
  "signature": "deleteTeamMember(id: string)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": true
 },
 "importTeamMembers": {
  "signature": "importTeamMembers(rows: TeamImportRow[])",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": true
 },
 "removeMembershipForm": {
  "signature": "removeMembershipForm(id: string)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  name: z.string().trim().min(1, \"Indica o nome\"),\n  role: loc,\n  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),\n  photoUrl: optUrl,\n  linkedin: optUrl,\n  year: optUrl,\n  visible: z.boolean(),\n});\nconst importRow = z.object({\n  name: z.string().trim().min(1).max(120),\n  rolePt: z.string().trim().max(160),\n  roleEn: z.string().trim().max(160),\n  department: z.string().trim().max(120),\n  year: z.string().trim().max(20),\n  linkedin: z.string().trim().max(300),\n  visible: z.boolean(),\n});",
  "permission": "team:write",
  "confirm": true
 },
 "saveTimelineItem": {
  "signature": "saveTimelineItem(data: TimelineInput)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  year: z.number().int().min(2000).max(2100),\n  title: loc,\n  subtitle: loc,\n  images: z.array(z.string().min(1)).max(40, \"Máximo de 40 imagens\"),\n  tag: z.string().trim().max(40).nullable().optional().transform((v) => v || null),\n});",
  "permission": "history:write",
  "confirm": false
 },
 "moveTimelineItem": {
  "signature": "moveTimelineItem(id: string, dir: \"up\" | \"down\")",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  year: z.number().int().min(2000).max(2100),\n  title: loc,\n  subtitle: loc,\n  images: z.array(z.string().min(1)).max(40, \"Máximo de 40 imagens\"),\n  tag: z.string().trim().max(40).nullable().optional().transform((v) => v || null),\n});",
  "permission": "history:write",
  "confirm": false
 },
 "reorderTimeline": {
  "signature": "reorderTimeline(year: number, ids: string[])",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  year: z.number().int().min(2000).max(2100),\n  title: loc,\n  subtitle: loc,\n  images: z.array(z.string().min(1)).max(40, \"Máximo de 40 imagens\"),\n  tag: z.string().trim().max(40).nullable().optional().transform((v) => v || null),\n});",
  "permission": "history:write",
  "confirm": false
 },
 "deleteTimelineItem": {
  "signature": "deleteTimelineItem(id: string)",
  "schemas": "const input = z.object({\n  id: idSchema.optional(),\n  year: z.number().int().min(2000).max(2100),\n  title: loc,\n  subtitle: loc,\n  images: z.array(z.string().min(1)).max(40, \"Máximo de 40 imagens\"),\n  tag: z.string().trim().max(40).nullable().optional().transform((v) => v || null),\n});",
  "permission": "history:write",
  "confirm": true
 }
};

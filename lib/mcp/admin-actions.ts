import "server-only";
// GERADO a partir de app/admin/_actions/*.ts (ver CLAUDE.md → MCP). Para acrescentar ações novas, volta a gerar.
import * as applications from "@/app/admin/_actions/applications";
import * as competitions from "@/app/admin/_actions/competitions";
import * as contacts from "@/app/admin/_actions/contacts";
import * as content from "@/app/admin/_actions/content";
import * as departments from "@/app/admin/_actions/departments";
import * as emails from "@/app/admin/_actions/emails";
import * as events from "@/app/admin/_actions/events";
import * as files from "@/app/admin/_actions/files";
import * as form from "@/app/admin/_actions/form";
import * as interviews from "@/app/admin/_actions/interviews";
import * as inventory_access from "@/app/admin/_actions/inventory-access";
import * as newsletter from "@/app/admin/_actions/newsletter";
import * as notifications from "@/app/admin/_actions/notifications";
import * as partnerships from "@/app/admin/_actions/partnerships";
import * as projects from "@/app/admin/_actions/projects";
import * as settings from "@/app/admin/_actions/settings";
import * as sponsors from "@/app/admin/_actions/sponsors";
import * as team from "@/app/admin/_actions/team";
import * as timeline from "@/app/admin/_actions/timeline";

type Fn = (...a: unknown[]) => Promise<unknown>;
export type AdminActionEntry = { run: (args: Record<string, unknown>) => Promise<unknown>; permission: string; confirm: boolean };

export const ADMIN_ACTIONS: Record<string, AdminActionEntry> = {
  setChoiceStatus: { run: (fn => (a) => fn(a))(applications.setChoiceStatus as Fn), permission: "applications:write", confirm: false },
  saveNotes: { run: (fn => (a) => fn(a))(applications.saveNotes as Fn), permission: "applications:write", confirm: false },
  archiveApplications: { run: (fn => (a) => fn(a))(applications.archiveApplications as Fn), permission: "applications:write", confirm: false },
  archiveCycle: { run: (fn => (a) => fn(a))(applications.archiveCycle as Fn), permission: "applications:write", confirm: true },
  deleteApplication: { run: (fn => (a) => fn(a))(applications.deleteApplication as Fn), permission: "applications:delete", confirm: true },
  createCycle: { run: (fn => (a) => fn(a))(applications.createCycle as Fn), permission: "applications:write", confirm: false },
  setActiveCycle: { run: (fn => (a) => fn(a))(applications.setActiveCycle as Fn), permission: "applications:write", confirm: false },
  renameCycle: { run: (fn => (a) => fn(a))(applications.renameCycle as Fn), permission: "applications:write", confirm: false },
  saveCompetition: { run: (fn => (a) => fn(a))(competitions.saveCompetition as Fn), permission: "competitions:write", confirm: false },
  deleteCompetition: { run: (fn => (a) => fn(a.id))(competitions.deleteCompetition as Fn), permission: "competitions:write", confirm: true },
  archiveCompetition: { run: (fn => (a) => fn(a.id, a.archived))(competitions.archiveCompetition as Fn), permission: "competitions:write", confirm: false },
  setContactStatus: { run: (fn => (a) => fn(a))(contacts.setContactStatus as Fn), permission: "contacts:write", confirm: false },
  archiveContacts: { run: (fn => (a) => fn(a))(contacts.archiveContacts as Fn), permission: "contacts:write", confirm: false },
  deleteContacts: { run: (fn => (a) => fn(a))(contacts.deleteContacts as Fn), permission: "contacts:write", confirm: true },
  saveContent: { run: (fn => (a) => fn(a))(content.saveContent as Fn), permission: "content:write", confirm: false },
  saveBrand: { run: (fn => (a) => fn(a))(content.saveBrand as Fn), permission: "content:write", confirm: false },
  saveDepartment: { run: (fn => (a) => fn(a))(departments.saveDepartment as Fn), permission: "departments:write", confirm: false },
  setDepartmentFlag: { run: (fn => (a) => fn(a.id, a.flag, a.value))(departments.setDepartmentFlag as Fn), permission: "departments:write", confirm: false },
  moveDepartment: { run: (fn => (a) => fn(a.id, a.dir))(departments.moveDepartment as Fn), permission: "departments:write", confirm: false },
  deleteDepartment: { run: (fn => (a) => fn(a.id))(departments.deleteDepartment as Fn), permission: "departments:write", confirm: true },
  saveApplyTexts: { run: (fn => (a) => fn(a))(departments.saveApplyTexts as Fn), permission: "applications:write", confirm: false },
  setDepartmentVacancies: { run: (fn => (a) => fn(a))(departments.setDepartmentVacancies as Fn), permission: "applications:write", confirm: false },
  resendEmail: { run: (fn => (a) => fn(a))(emails.resendEmail as Fn), permission: "emails:read", confirm: false },
  saveEvent: { run: (fn => (a) => fn(a))(events.saveEvent as Fn), permission: "events:write", confirm: false },
  deleteEvent: { run: (fn => (a) => fn(a.id))(events.deleteEvent as Fn), permission: "events:write", confirm: true },
  archiveEvent: { run: (fn => (a) => fn(a.id, a.archived))(events.archiveEvent as Fn), permission: "events:write", confirm: false },
  deleteFile: { run: (fn => (a) => fn(a.url))(files.deleteFile as Fn), permission: "files:manage", confirm: true },
  saveFormField: { run: (fn => (a) => fn(a))(form.saveFormField as Fn), permission: "form:manage", confirm: false },
  setFormFieldFlag: { run: (fn => (a) => fn(a.id, a.flag, a.value))(form.setFormFieldFlag as Fn), permission: "form:manage", confirm: false },
  reorderFormFields: { run: (fn => (a) => fn(a.ids))(form.reorderFormFields as Fn), permission: "form:manage", confirm: false },
  deleteFormField: { run: (fn => (a) => fn(a.id))(form.deleteFormField as Fn), permission: "form:manage", confirm: true },
  createSlot: { run: (fn => (a) => fn(a))(interviews.createSlot as Fn), permission: "interviews:manage", confirm: false },
  createSlotsBulk: { run: (fn => (a) => fn(a))(interviews.createSlotsBulk as Fn), permission: "interviews:manage", confirm: false },
  copyWeek: { run: (fn => (a) => fn(a))(interviews.copyWeek as Fn), permission: "interviews:manage", confirm: false },
  deleteSlots: { run: (fn => (a) => fn(a))(interviews.deleteSlots as Fn), permission: "interviews:manage", confirm: true },
  releaseBooking: { run: (fn => (a) => fn(a))(interviews.releaseBooking as Fn), permission: "interviews:manage", confirm: false },
  addInterviewNote: { run: (fn => (a) => fn(a))(interviews.addInterviewNote as Fn), permission: "applications:write", confirm: false },
  inviteInventoryUser: { run: (fn => (a) => fn(a))(inventory_access.inviteInventoryUser as Fn), permission: "inventory:access", confirm: false },
  resendInventoryInvite: { run: (fn => (a) => fn(a))(inventory_access.resendInventoryInvite as Fn), permission: "inventory:access", confirm: false },
  revokeInventoryInvite: { run: (fn => (a) => fn(a))(inventory_access.revokeInventoryInvite as Fn), permission: "inventory:access", confirm: true },
  removeInventoryUser: { run: (fn => (a) => fn(a))(inventory_access.removeInventoryUser as Fn), permission: "inventory:access", confirm: true },
  removeSubscriber: { run: (fn => (a) => fn(a.id))(newsletter.removeSubscriber as Fn), permission: "newsletter:manage", confirm: true },
  createIssue: { run: (fn => (a) => fn(a))(newsletter.createIssue as Fn), permission: "newsletter:manage", confirm: false },
  deleteIssue: { run: (fn => (a) => fn(a.id))(newsletter.deleteIssue as Fn), permission: "newsletter:manage", confirm: true },
  sendIssueChunk: { run: (fn => (a) => fn(a.issueId, a.cursor))(newsletter.sendIssueChunk as Fn), permission: "newsletter:manage", confirm: true },
  addSubscribers: { run: (fn => (a) => fn(a))(newsletter.addSubscribers as Fn), permission: "newsletter:manage", confirm: false },
  saveNotifications: { run: (fn => (a) => fn(a))(notifications.saveNotifications as Fn), permission: "notifications:manage", confirm: false },
  sendTestNotifications: { run: (fn => () => fn())(notifications.sendTestNotifications as Fn), permission: "notifications:manage", confirm: false },
  saveCompany: { run: (fn => (a) => fn(a))(partnerships.saveCompany as Fn), permission: "partnerships:write", confirm: false },
  setCompanyStage: { run: (fn => (a) => fn(a.id, a.stage))(partnerships.setCompanyStage as Fn), permission: "partnerships:write", confirm: false },
  archiveCompany: { run: (fn => (a) => fn(a.id, a.archived))(partnerships.archiveCompany as Fn), permission: "partnerships:write", confirm: false },
  deleteCompany: { run: (fn => (a) => fn(a.id))(partnerships.deleteCompany as Fn), permission: "partnerships:write", confirm: true },
  importCompanies: { run: (fn => (a) => fn(a.rows))(partnerships.importCompanies as Fn), permission: "partnerships:write", confirm: true },
  saveCommunication: { run: (fn => (a) => fn(a))(partnerships.saveCommunication as Fn), permission: "partnerships:write", confirm: false },
  deleteCommunication: { run: (fn => (a) => fn(a.id))(partnerships.deleteCommunication as Fn), permission: "partnerships:write", confirm: true },
  saveTask: { run: (fn => (a) => fn(a))(partnerships.saveTask as Fn), permission: "partnerships:write", confirm: false },
  setTaskDone: { run: (fn => (a) => fn(a.id, a.done))(partnerships.setTaskDone as Fn), permission: "partnerships:write", confirm: false },
  deleteTask: { run: (fn => (a) => fn(a.id))(partnerships.deleteTask as Fn), permission: "partnerships:write", confirm: true },
  saveNeed: { run: (fn => (a) => fn(a))(partnerships.saveNeed as Fn), permission: "partnerships:write", confirm: false },
  deleteNeed: { run: (fn => (a) => fn(a.id))(partnerships.deleteNeed as Fn), permission: "partnerships:write", confirm: true },
  saveTemplate: { run: (fn => (a) => fn(a))(partnerships.saveTemplate as Fn), permission: "partnerships:write", confirm: false },
  deleteTemplate: { run: (fn => (a) => fn(a.id))(partnerships.deleteTemplate as Fn), permission: "partnerships:write", confirm: true },
  saveSponsorship: { run: (fn => (a) => fn(a))(partnerships.saveSponsorship as Fn), permission: "partnerships:write", confirm: false },
  setSponsorshipPhase: { run: (fn => (a) => fn(a.id, a.phase))(partnerships.setSponsorshipPhase as Fn), permission: "partnerships:write", confirm: false },
  deleteSponsorship: { run: (fn => (a) => fn(a.id))(partnerships.deleteSponsorship as Fn), permission: "partnerships:write", confirm: true },
  saveContact: { run: (fn => (a) => fn(a))(partnerships.saveContact as Fn), permission: "partnerships:write", confirm: false },
  deleteContact: { run: (fn => (a) => fn(a.id))(partnerships.deleteContact as Fn), permission: "partnerships:write", confirm: true },
  saveCounterpart: { run: (fn => (a) => fn(a))(partnerships.saveCounterpart as Fn), permission: "partnerships:write", confirm: false },
  setCounterpartDone: { run: (fn => (a) => fn(a.id, a.done))(partnerships.setCounterpartDone as Fn), permission: "partnerships:write", confirm: false },
  deleteCounterpart: { run: (fn => (a) => fn(a.id))(partnerships.deleteCounterpart as Fn), permission: "partnerships:write", confirm: true },
  saveProject: { run: (fn => (a) => fn(a))(projects.saveProject as Fn), permission: "projects:write", confirm: false },
  moveProject: { run: (fn => (a) => fn(a.id, a.dir))(projects.moveProject as Fn), permission: "projects:write", confirm: false },
  setProjectVisible: { run: (fn => (a) => fn(a.id, a.visible))(projects.setProjectVisible as Fn), permission: "projects:write", confirm: false },
  deleteProject: { run: (fn => (a) => fn(a.id))(projects.deleteProject as Fn), permission: "projects:write", confirm: true },
  saveProjectSections: { run: (fn => (a) => fn(a))(projects.saveProjectSections as Fn), permission: "projects:write", confirm: false },
  saveStats: { run: (fn => (a) => fn(a))(settings.saveStats as Fn), permission: "content:write", confirm: false },
  setRecruitmentOpen: { run: (fn => (a) => fn(a.open))(settings.setRecruitmentOpen as Fn), permission: "applications:write", confirm: false },
  saveHomeSettings: { run: (fn => (a) => fn(a))(settings.saveHomeSettings as Fn), permission: "content:write", confirm: false },
  saveSponsorCategory: { run: (fn => (a) => fn(a))(sponsors.saveSponsorCategory as Fn), permission: "sponsors:write", confirm: false },
  moveSponsorCategory: { run: (fn => (a) => fn(a.id, a.dir))(sponsors.moveSponsorCategory as Fn), permission: "sponsors:write", confirm: false },
  deleteSponsorCategory: { run: (fn => (a) => fn(a.id))(sponsors.deleteSponsorCategory as Fn), permission: "sponsors:write", confirm: true },
  saveSponsor: { run: (fn => (a) => fn(a))(sponsors.saveSponsor as Fn), permission: "sponsors:write", confirm: false },
  moveSponsor: { run: (fn => (a) => fn(a.id, a.dir))(sponsors.moveSponsor as Fn), permission: "sponsors:write", confirm: false },
  deleteSponsor: { run: (fn => (a) => fn(a.id))(sponsors.deleteSponsor as Fn), permission: "sponsors:write", confirm: true },
  reorderSponsorCategories: { run: (fn => (a) => fn(a.ids))(sponsors.reorderSponsorCategories as Fn), permission: "sponsors:write", confirm: false },
  reorderSponsors: { run: (fn => (a) => fn(a.categoryId, a.ids))(sponsors.reorderSponsors as Fn), permission: "sponsors:write", confirm: false },
  setSponsorFlags: { run: (fn => (a) => fn(a.id, a.data))(sponsors.setSponsorFlags as Fn), permission: "sponsors:write", confirm: false },
  setSponsorCategoryVisible: { run: (fn => (a) => fn(a.id, a.visible, a.year))(sponsors.setSponsorCategoryVisible as Fn), permission: "sponsors:write", confirm: false },
  setSponsorCategory: { run: (fn => (a) => fn(a.id, a.categoryId))(sponsors.setSponsorCategory as Fn), permission: "sponsors:write", confirm: false },
  copySponsors: { run: (fn => (a) => fn(a.from, a.to, a.ids))(sponsors.copySponsors as Fn), permission: "sponsors:write", confirm: false },
  addSponsorYear: { run: (fn => (a) => fn(a.start, a.copyFrom))(sponsors.addSponsorYear as Fn), permission: "sponsors:write", confirm: false },
  setActiveSponsorYear: { run: (fn => (a) => fn(a.year))(sponsors.setActiveSponsorYear as Fn), permission: "sponsors:write", confirm: true },
  removeSponsorYear: { run: (fn => (a) => fn(a.year, a.deleteSponsors))(sponsors.removeSponsorYear as Fn), permission: "sponsors:write", confirm: true },
  saveTeamMember: { run: (fn => (a) => fn(a))(team.saveTeamMember as Fn), permission: "team:write", confirm: false },
  moveTeamMember: { run: (fn => (a) => fn(a.id, a.dir))(team.moveTeamMember as Fn), permission: "team:write", confirm: false },
  reorderTeam: { run: (fn => (a) => fn(a.ids))(team.reorderTeam as Fn), permission: "team:write", confirm: false },
  setTeamVisibility: { run: (fn => (a) => fn(a.ids, a.visible))(team.setTeamVisibility as Fn), permission: "team:write", confirm: false },
  deleteTeamMember: { run: (fn => (a) => fn(a.id))(team.deleteTeamMember as Fn), permission: "team:write", confirm: true },
  importTeamMembers: { run: (fn => (a) => fn(a.rows))(team.importTeamMembers as Fn), permission: "team:write", confirm: true },
  removeMembershipForm: { run: (fn => (a) => fn(a.id))(team.removeMembershipForm as Fn), permission: "team:write", confirm: true },
  saveTimelineItem: { run: (fn => (a) => fn(a))(timeline.saveTimelineItem as Fn), permission: "history:write", confirm: false },
  moveTimelineItem: { run: (fn => (a) => fn(a.id, a.dir))(timeline.moveTimelineItem as Fn), permission: "history:write", confirm: false },
  reorderTimeline: { run: (fn => (a) => fn(a.year, a.ids))(timeline.reorderTimeline as Fn), permission: "history:write", confirm: false },
  deleteTimelineItem: { run: (fn => (a) => fn(a.id))(timeline.deleteTimelineItem as Fn), permission: "history:write", confirm: true },
};

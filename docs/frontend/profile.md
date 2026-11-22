# Naukri-Clone Profile Page — Frontend Implementation Guide

## Stack
- React + TypeScript
- Tailwind CSS
- shadcn/ui
- React Hook Form + Zod
- Axios + React Query (`@tanstack/react-query`)

---

## Folder Structure

```
src/
├── api/
│   └── profile.api.ts           # all PUT /users/me calls
├── hooks/
│   └── useProfile.ts            # useQuery + useMutation wrappers
├── store/
│   └── authStore.ts             # zustand: user state
├── pages/
│   └── ProfilePage.tsx          # main page layout
├── components/
│   └── profile/
│       ├── ProfileHeader.tsx
│       ├── QuickLinks.tsx
│       ├── sections/
│       │   ├── ResumeSection.tsx
│       │   ├── HeadlineSection.tsx
│       │   ├── KeySkillsSection.tsx
│       │   ├── EmploymentSection.tsx
│       │   ├── EducationSection.tsx
│       │   ├── ITSkillsSection.tsx
│       │   ├── ProjectsSection.tsx
│       │   ├── ProfileSummarySection.tsx
│       │   ├── AccomplishmentsSection.tsx
│       │   ├── CareerProfileSection.tsx
│       │   └── PersonalDetailsSection.tsx
│       └── modals/
│           ├── BasicInfoModal.tsx
│           ├── HeadlineModal.tsx
│           ├── KeySkillsModal.tsx
│           ├── EmploymentModal.tsx
│           ├── EducationModal.tsx
│           ├── ITSkillModal.tsx
│           ├── ProjectModal.tsx
│           ├── ProfileSummaryModal.tsx
│           ├── OnlineProfileModal.tsx
│           ├── WorkSampleModal.tsx
│           ├── CertificationModal.tsx
│           ├── AcademicAchievementModal.tsx
│           ├── CareerProfileModal.tsx
│           └── PersonalDetailsModal.tsx
```

---

## API Layer — `api/profile.api.ts`

```ts
import axios from "@/lib/axios";   // axios instance with Authorization header

export const getMe = () =>
  axios.get("/users/me").then((r) => r.data.user);

// single PUT for every section — just pass the slice you want to update
export const updateProfile = (payload: Record<string, unknown>) =>
  axios.put("/users/me", payload).then((r) => r.data.user);
```

---

## Hook — `hooks/useProfile.ts`

```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getMe, updateProfile } from "@/api/profile.api";
import { toast } from "sonner";

export const PROFILE_KEY = ["profile", "me"];

export function useProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: getMe });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PROFILE_KEY });
      toast.success("Profile updated");
    },
    onError: () => toast.error("Update failed"),
  });
}
```

---

## Modal Base Pattern

Every edit modal follows this exact pattern:

```tsx
// modals/EmploymentModal.tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUpdateProfile } from "@/hooks/useProfile";

const schema = z.object({ /* fields */ });
type FormData = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  defaultValues?: Partial<FormData>;   // pre-fill on edit
  itemId?: string;                     // present = edit mode, absent = add mode
}

export function EmploymentModal({ open, onClose, defaultValues, itemId }: Props) {
  const { mutateAsync, isPending } = useUpdateProfile();
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues ?? {},
  });

  async function onSubmit(data: FormData) {
    // for array sections: send the full updated array (merge in parent)
    await mutateAsync({ employment: data });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{itemId ? "Edit" : "Add"} Employment</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* fields */}
          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? "Saving…" : "Save"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

---

## Sections & Modals Specification

### 1. Profile Header

**Trigger:** pencil icon on the top card  
**Modal:** `BasicInfoModal`  
**Fields:**

| Field | Input | Validation |
|---|---|---|
| name | Input | required, 2–50 chars |
| currentDesignation | Input | optional |
| currentCompany | Input | optional |
| currentCity | Input | optional |
| currentCountry | Input | optional |
| totalExperienceYears | NumberInput | 0–50 |
| totalExperienceMonths | NumberInput 0–11 | |
| currentSalary | NumberInput | optional |
| salaryCurrency | Select: INR/USD/EUR | |
| noticePeriod | Select: Immediate / 15 days / 1 Month / 2 Months / 3 Months | |
| mobile | Input | optional |

**API payload:** all fields above flat on root

---

### 2. Resume

**Trigger:** "Update resume" button  
**Modal:** `ResumeModal`  
**Note:** demo phase — no file upload, just metadata fields  
**Fields:**

| Field | Input |
|---|---|
| fileUrl | Input (URL) |
| originalFileName | Input |
| format | Select: pdf/doc/docx/rtf |
| fileSize | NumberInput (bytes) |
| uploadedAt | DatePicker |

**API payload:**
```json
{ "resume": { ...fields } }
```

---

### 3. Resume Headline

**Trigger:** pencil icon next to "Resume headline"  
**Modal:** `HeadlineModal`  
**Fields:**

| Field | Input | Validation |
|---|---|---|
| headline | Textarea | max 250 chars |

**API payload:** `{ "headline": "..." }`

---

### 4. Key Skills

**Trigger:** pencil icon next to "Key skills"  
**Modal:** `KeySkillsModal`  
**UI:** tag-input (type skill name → Enter adds a tag chip, × removes it)  
**State:** array of `{ skillName, displayOrder }`  
**API payload:** `{ "keySkills": [...] }`

---

### 5. Employment

**Trigger:** "Add employment" button (add) | pencil on each entry (edit)  
**Modal:** `EmploymentModal`  
**Fields:**

| Field | Input |
|---|---|
| designation | Input |
| companyName | Input |
| employmentType | Select: Full-time / Part-time / Freelance / Internship / Contract |
| workMode | Select: Onsite / Remote / Hybrid |
| startDate | MonthYearPicker |
| currentlyWorking | Checkbox → hides endDate when checked |
| endDate | MonthYearPicker (hidden if currentlyWorking) |
| noticePeriod | Input |
| description | Textarea |
| topSkills | TagInput (comma-separated) |

**Array merge strategy (in parent component):**
```ts
// Add
const updated = [...(user.employment ?? []), newEntry];
// Edit
const updated = user.employment.map((e) => e._id === itemId ? { ...e, ...edited } : e);
// Delete
const updated = user.employment.filter((e) => e._id !== itemId);
await updateProfile({ employment: updated });
```

**API payload:** `{ "employment": [fullArray] }`

---

### 6. Education

**Trigger:** "Add education" / pencil  
**Modal:** `EducationModal`  
**Fields:**

| Field | Input |
|---|---|
| level | Select: Class X / Class XII / Diploma / Bachelor's / Master's / Doctorate / Other |
| degree | Input |
| specialization | Input |
| institutionName | Input |
| universityOrBoard | Input |
| startYear | YearSelect |
| endYear | YearSelect |
| gradingSystem | Select: Percentage / CGPA / GPA |
| grade | Input |
| courseType | Select: Full-time / Part-time / Distance |

**API payload:** `{ "education": [fullArray] }`

---

### 7. IT Skills

**Trigger:** "Add details" / pencil on each row  
**Modal:** `ITSkillModal`  
**Fields:**

| Field | Input |
|---|---|
| skillName | Input |
| version | Input (optional) |
| lastUsedYear | YearSelect |
| experienceYears | NumberInput |
| experienceMonths | NumberInput 0–11 |

**API payload:** `{ "itSkills": [fullArray] }`

---

### 8. Projects

**Trigger:** "Add project" / pencil  
**Modal:** `ProjectModal`  
**Fields:**

| Field | Input |
|---|---|
| title | Input |
| clientOrOrg | Input |
| location | Input |
| workMode | Select: Onsite / Remote / Hybrid |
| startDate | MonthYearPicker |
| currentlyWorking | Checkbox |
| endDate | MonthYearPicker (hidden if currentlyWorking) |
| engagementType | Select: Full-time / Part-time / Freelance |
| description | Textarea |
| technologiesUsed | TagInput |
| projectUrl | Input (URL) |

**API payload:** `{ "projects": [fullArray] }`

---

### 9. Profile Summary

**Trigger:** pencil icon  
**Modal:** `ProfileSummaryModal`  
**Fields:**

| Field | Input | Validation |
|---|---|---|
| profileSummary | Textarea | max 2000 chars |

**API payload:** `{ "profileSummary": "..." }`

---

### 10. Accomplishments — 8 Sub-sections

Each sub-section has its own modal. All are merged into the `accomplishments` object.

#### 10a. Online Profiles — `OnlineProfileModal`

| Field | Input |
|---|---|
| platform | Input (GitHub / LinkedIn / Portfolio / Other) |
| url | Input (URL) |
| description | Textarea |

#### 10b. Work Samples — `WorkSampleModal`

| Field | Input |
|---|---|
| title | Input |
| url | Input |
| duration | Input (e.g. "Jun 2025 – Apr 2026") |
| description | Textarea |

#### 10c. Research Publications — `ResearchModal`

| Field | Input |
|---|---|
| title | Input |
| url | Input |
| publisher | Input |
| publicationDate | DatePicker |
| description | Textarea |

#### 10d. Presentations — `PresentationModal`

| Field | Input |
|---|---|
| title | Input |
| url | Input |
| description | Textarea |

#### 10e. Patents — `PatentModal`

| Field | Input |
|---|---|
| title | Input |
| patentNumber | Input |
| filingDate | DatePicker |
| status | Input |
| description | Textarea |

#### 10f. Certifications — `CertificationModal`

| Field | Input |
|---|---|
| name | Input |
| issuingOrganization | Input |
| issueDate | DatePicker |
| expiryDate | DatePicker |
| credentialId | Input |
| credentialUrl | Input |

#### 10g. Academic Achievements — `AcademicModal`

| Field | Input |
|---|---|
| title | Input |
| issuingInstitution | Input |
| achievementDate | DatePicker |
| description | Textarea |

#### 10h. Others — `OtherAccomplishmentModal`

| Field | Input |
|---|---|
| title | Input |
| description | Textarea |
| url | Input |

**Accomplishments merge strategy:**
```ts
// always send the full accomplishments object with the updated sub-array
await updateProfile({
  accomplishments: {
    ...user.accomplishments,
    certifications: updatedCertificationsArray,
  },
});
```

---

### 11. Career Profile

**Trigger:** pencil icon  
**Modal:** `CareerProfileModal`  
**Fields:**

| Field | Input |
|---|---|
| currentIndustry | Input |
| department | Input |
| roleCategory | Input |
| jobRole | Input |
| desiredJobType | Select: Permanent / Contractual / Both |
| desiredEmploymentType | Select: Full-time / Part-time / Both |
| preferredJobRoles | TagInput |
| preferredLocations | TagInput |
| preferredSalary | NumberInput |
| currency | Select: INR / USD / EUR |
| preferredShift | Select: Day / Night / Flexible |

**API payload:** `{ "careerProfile": { ...fields } }`

---

### 12. Personal Details

**Trigger:** pencil icon (single modal covering all sub-sections with tabs)  
**Modal:** `PersonalDetailsModal` — use shadcn `Tabs` with 4 tabs

**Tab 1 — Personal**

| Field | Input |
|---|---|
| gender | Select: Male / Female / Other / Prefer not to say |
| maritalStatus | Select: Single / Married / Divorced / Widowed |
| dateOfBirth | DatePicker |
| category | Input (General / OBC / SC / ST / Other) |
| workPermit | TagInput (countries) |
| nationality | Input |
| disabilityStatus | Select: Do not have disability / Have disability |

**Tab 2 — Address**

| Field | Input |
|---|---|
| country | Input |
| state | Input |
| city | Input |
| area | Input |
| postalCode | Input |
| fullAddress | Textarea |

**Tab 3 — Languages**

Dynamic list: each row has `language`, `read`, `write`, `speak` (all Select: Basic/Proficient/Expert)  
Add row button, delete row button.

**Tab 4 — Other**

| Field | Input |
|---|---|
| hasMilitaryExperience | Switch |
| militaryExperienceDetails | Textarea (shown if switch on) |
| hasCareerBreak | Switch |
| careerBreakStart | DatePicker (shown if switch on) |
| careerBreakEnd | DatePicker (shown if switch on) |
| careerBreakReason | Input (shown if switch on) |

**API payload:** `{ "personalDetails": { ...all fields } }`

---

## Page Layout — `ProfilePage.tsx`

```tsx
export function ProfilePage() {
  const { data: user, isLoading } = useProfile();
  if (isLoading) return <ProfileSkeleton />;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-6 flex gap-6">

        {/* Left sidebar */}
        <aside className="w-56 shrink-0 hidden lg:block">
          <QuickLinks />
        </aside>

        {/* Main content */}
        <main className="flex-1 space-y-4">
          <ProfileHeader user={user} />
          <ResumeSection user={user} />
          <HeadlineSection user={user} />
          <KeySkillsSection user={user} />
          <EmploymentSection user={user} />
          <EducationSection user={user} />
          <ITSkillsSection user={user} />
          <ProjectsSection user={user} />
          <ProfileSummarySection user={user} />
          <AccomplishmentsSection user={user} />
          <CareerProfileSection user={user} />
          <PersonalDetailsSection user={user} />
        </main>

      </div>
    </div>
  );
}
```

---

## Section Card Pattern

Every section uses this wrapper:

```tsx
function SectionCard({ id, title, onAdd, children }: SectionCardProps) {
  return (
    <div id={id} className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        {onAdd && (
          <Button variant="ghost" className="text-blue-600 text-sm font-medium" onClick={onAdd}>
            + Add {title}
          </Button>
        )}
      </div>
      {children}
    </div>
  );
}
```

---

## shadcn Components Used

Install these:

```bash
npx shadcn@latest add dialog form input textarea select checkbox switch button badge tabs label separator
```

---

## Completion Percentage (optional, visual only)

Compute client-side from the user object:

```ts
function calcCompletion(user: User): number {
  const checks = [
    !!user.headline,
    (user.keySkills?.length ?? 0) > 0,
    (user.employment?.length ?? 0) > 0,
    (user.education?.length ?? 0) > 0,
    (user.itSkills?.length ?? 0) > 0,
    (user.projects?.length ?? 0) > 0,
    !!user.profileSummary,
    !!user.resume?.fileUrl,
    !!user.careerProfile?.currentIndustry,
    !!user.personalDetails?.dateOfBirth,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
```

Display as a circular progress ring around the avatar in `ProfileHeader`.

---

## Quick Links Sidebar

Smooth-scroll to section `id`:

```tsx
const links = [
  { label: "Resume", id: "resume" },
  { label: "Resume headline", id: "headline" },
  { label: "Key skills", id: "keyskills" },
  { label: "Employment", id: "employment" },
  { label: "Education", id: "education" },
  { label: "IT skills", id: "itskills" },
  { label: "Projects", id: "projects" },
  { label: "Profile summary", id: "summary" },
  { label: "Accomplishments", id: "accomplishments" },
  { label: "Career profile", id: "career" },
  { label: "Personal details", id: "personal" },
];
```

```tsx
<a href={`#${link.id}`} onClick={(e) => {
  e.preventDefault();
  document.getElementById(link.id)?.scrollIntoView({ behavior: "smooth" });
}}>
  {link.label}
</a>
```

---

## Key Rules

1. **Never partial-update arrays.** Always send the full array for `employment`, `education`, `itSkills`, `projects`, `keySkills`. Merge in the component before calling `updateProfile`.
2. **Modals are uncontrolled forms.** `defaultValues` are set once on open. Reset form `onClose`.
3. **One mutation, many payloads.** `useUpdateProfile` calls `PUT /users/me` — just change what you pass.
4. **Optimistic UI optional.** Invalidate query on success; React Query re-fetches automatically.
5. **Auth token.** Set in Axios instance interceptor — never pass manually per-call.
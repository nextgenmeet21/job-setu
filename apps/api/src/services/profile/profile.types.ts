export type RequiredOnboardingStepKey =
  | "basic"
  | "category"
  | "education"
  | "preferences"
  | "resume";

export interface HydratedProfileResponse {
  user: {
    id: string;
    name: string | null;
    email: string;
    email_verified_at: string | null;
    avatar: string | null;
    onboarding_step: number;
    onboarding_completed_at: string | null;
    onboarding_completed: boolean;
    status: "active" | "blocked";
    last_login_at: string | null;
  };
  profile: {
    dob: string | null;
    gender: "male" | "female" | "other" | null;
    mobile: string | null;
    domicile_state_id: string | null;
    city_id: string | null;
    category_id: string | null;
    is_pwbd: boolean | null;
    pwbd_type: string | null;
    is_ex_serviceman: boolean | null;
    total_experience_months: number;
    open_to_all_india: boolean;
    typing_speed_en: number | null;
    typing_speed_hi: number | null;
    completion_percent: number;
  };
  educations: Array<{
    id: string;
    level: "10th" | "12th" | "Diploma" | "Graduation" | "Post-graduation" | "PhD";
    degree_id: string | null;
    specialisation_id: string | null;
    institution: string;
    passing_year: number;
    score: number | null;
    score_type: "percent" | "cgpa" | null;
    status: "completed" | "final_year";
  }>;
  skills: {
    skill_ids: string[];
    custom_skills: string[];
    certification_ids: string[];
    typing_speed_en: number | null;
    typing_speed_hi: number | null;
  };
  experiences: Array<{
    id: string;
    organisation: string;
    title: string;
    from: string;
    to: string | null;
    is_current: boolean;
  }>;
  preferences: {
    state_ids: string[];
    org_type_ids: string[];
    job_role_ids: string[];
    open_to_all_india: boolean;
  };
  resume: {
    id: string;
    original_name: string;
    mime: string;
    size: number;
    updated_at: string | null;
  } | null;
  completion: {
    percent: number;
    required_steps_done: Record<RequiredOnboardingStepKey, boolean>;
    missing_required_steps: RequiredOnboardingStepKey[];
  };
}

export class ProfileValidationError extends Error {
  public readonly statusCode: number;
  public readonly field?: string;

  constructor(message: string, field?: string, statusCode = 400) {
    super(message);
    this.name = "ProfileValidationError";
    this.field = field;
    this.statusCode = statusCode;
  }
}

export class ProfileNotFoundError extends Error {
  public readonly statusCode = 404;

  constructor(message = "Resource not found.") {
    super(message);
    this.name = "ProfileNotFoundError";
  }
}

import { Types } from "mongoose";
import {
  CandidateCertification,
  CandidateEducation,
  CandidateExperience,
  CandidatePreference,
  CandidateProfile,
  CandidateSkill,
  Device,
  JobAlertSubscription,
  JobMatch,
  Notification,
  NotificationSetting,
  Resume,
  SavedJob,
  SocialAccount,
  User,
} from "../../models/index.js";
import { ProfileNotFoundError } from "./profile.types.js";

/**
 * DPDP data export: every query lists the fields it returns, so secrets and
 * internal values (tokens, storage paths, provider ids) are never included.
 */
export async function buildCandidateDataExport(userId: Types.ObjectId | string) {
  const uid = new Types.ObjectId(userId);
  const user = await User.findOne({ _id: uid, deleted_at: null })
    .select(
      "-_id name email email_verified_at avatar status onboarding_completed_at last_login_at createdAt updatedAt",
    )
    .lean();
  if (!user) {
    throw new ProfileNotFoundError("Candidate account not found.");
  }

  const own = { user_id: uid, deleted_at: null };

  const [
    profile,
    educations,
    experiences,
    skills,
    certifications,
    preferences,
    resume,
    savedJobs,
    jobMatches,
    notifications,
    notificationSettings,
    devices,
    socialAccounts,
    jobAlerts,
  ] = await Promise.all([
    CandidateProfile.findOne(own)
      .select(
        "-_id dob gender mobile domicile_state_id city_id category_id is_pwbd pwbd_type is_ex_serviceman total_experience_months open_to_all_india typing_speed_en typing_speed_hi completion_percent createdAt updatedAt",
      )
      .populate("domicile_state_id city_id category_id", "name")
      .lean(),
    CandidateEducation.find(own)
      .select(
        "-_id level degree_id specialisation_id institution passing_year score score_type status createdAt",
      )
      .populate("degree_id specialisation_id", "name")
      .lean(),
    CandidateExperience.find(own)
      .select("-_id organisation title from to is_current createdAt")
      .lean(),
    CandidateSkill.find(own)
      .select("-_id skill_id custom_name createdAt")
      .populate("skill_id", "name")
      .lean(),
    CandidateCertification.find(own)
      .select("-_id certification_id createdAt")
      .populate("certification_id", "name")
      .lean(),
    CandidatePreference.findOne(own)
      .select("-_id state_ids org_type_ids job_role_ids updatedAt")
      .populate("state_ids org_type_ids job_role_ids", "name")
      .lean(),
    Resume.findOne(own)
      .select("-_id original_name mime size createdAt updatedAt")
      .lean(),
    SavedJob.find(own)
      .select("-_id job_id createdAt")
      .populate("job_id", "title slug")
      .lean(),
    JobMatch.find(own)
      .select("-_id job_id score matched_at")
      .populate("job_id", "title slug")
      .lean(),
    Notification.find(own)
      .select("-_id type title message data channel delivery_status read_at createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    NotificationSetting.find(own).select("-_id type push email updatedAt").lean(),
    Device.find(own)
      .select("-_id platform device_name last_seen_at createdAt")
      .lean(),
    SocialAccount.find(own)
      .select("-_id provider email is_private_email createdAt")
      .lean(),
    // Job alerts are stored by email, so only a verified email may claim them.
    user.email_verified_at
      ? JobAlertSubscription.find({ email: user.email, deleted_at: null })
          .select("-_id email category createdAt")
          .lean()
      : Promise.resolve([]),
  ]);

  return {
    exported_at: new Date().toISOString(),
    account: user,
    social_accounts: socialAccounts,
    profile,
    educations,
    experiences,
    skills,
    certifications,
    preferences,
    resume,
    saved_jobs: savedJobs,
    job_matches: jobMatches,
    notifications,
    notification_settings: notificationSettings,
    devices,
    job_alert_subscriptions: jobAlerts,
  };
}

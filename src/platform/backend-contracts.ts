/** Versioned transport contracts. Implementations must live behind authenticated server adapters. */
export type AccountKind = "personal" | "organization";
export type OrganizationRole = "owner" | "admin" | "finance_manager" | "member" | "viewer";
export type SubscriptionMode = "free" | "personal_pro" | "business_pro" | "enterprise" | "iroka";

export interface PublicProfile {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly phoneE164: string | null;
  readonly locale: "am-ET" | "en-ET";
  readonly accountKind: AccountKind;
  readonly createdAt: string;
}
export interface OrganizationProfile {
  readonly organizationId: string;
  readonly legalName: string;
  readonly displayName: string;
  readonly registrationNumber: string | null;
  readonly countryCode: string;
  readonly baseCurrency: string;
  readonly createdAt: string;
}
export interface SessionGrant {
  readonly accessToken: string;
  readonly accessTokenExpiresAt: string;
  readonly refreshToken: string;
  readonly sessionId: string;
}
export interface AuthenticatedSession {
  readonly profile: PublicProfile;
  readonly session: SessionGrant;
}
export interface RegisterRequest {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly accountKind: AccountKind;
  readonly locale: "am-ET" | "en-ET";
  readonly organization?: {
    readonly legalName: string;
    readonly displayName: string;
    readonly registrationNumber?: string | null;
  };
  readonly idempotencyKey: string;
}
export interface RegistrationChallenge {\n  readonly challengeId: string;\n  readonly maskedDestination: string;\n  readonly expiresAt: string;\n}\nexport interface EmailVerificationRequest { readonly challengeId: string; readonly oneTimeCode: string; readonly deviceId: string; }\nexport interface LoginRequest {
  readonly email: string;
  readonly password: string;
  readonly deviceId: string;
}
export interface RecoveryStartRequest {
  readonly email: string;
  readonly delivery: "email" | "sms";
}
export interface RecoveryCompleteRequest {
  readonly challengeId: string;
  readonly oneTimeCode: string;
  readonly newPassword: string;
}
export interface OrganizationMember {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: OrganizationRole;
  readonly status: "invited" | "active" | "suspended";
}
export interface SubscriptionEntitlement {
  readonly key: string;
  readonly enabled: boolean;
  readonly limit: number | null;
  readonly used: number;
}
export interface SubscriptionSummary {
  readonly mode: SubscriptionMode;
  readonly status: "active" | "trialing" | "past_due" | "cancelled" | "expired";
  readonly startedAt: string;
  readonly renewsAt: string | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly entitlements: readonly SubscriptionEntitlement[];
}
export interface SubscriptionPlan {
  readonly mode: SubscriptionMode;
  readonly name: string;
  readonly audience: "everyone" | "personal" | "business" | "enterprise" | "optional";
  readonly features: readonly string[];
  readonly limits: Readonly<Record<string, number | null>>;
  /** Prices are returned only from a configured billing provider; never hardcode or infer them. */
  readonly price: { readonly amountMinor: string; readonly currency: string; readonly interval: "month" | "year" } | null;
}
export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly requestId: string;
  readonly retryable: boolean;
}
export type ApiResponse<T> = { readonly ok: true; readonly data: T; readonly requestId: string } |
  { readonly ok: false; readonly error: ApiError };

/** Transport boundary used by the Android client. Implementations must use TLS and pinning policy. */
export interface MyfinApiClient {
  register(input: RegisterRequest): Promise<ApiResponse<RegistrationChallenge>>;\n  verifyEmail(input: EmailVerificationRequest): Promise<ApiResponse<AuthenticatedSession>>;
  login(input: LoginRequest): Promise<ApiResponse<AuthenticatedSession>>;
  refresh(refreshToken: string): Promise<ApiResponse<SessionGrant>>;
  logout(sessionId: string): Promise<ApiResponse<{ readonly revoked: true }>>;
  startRecovery(input: RecoveryStartRequest): Promise<ApiResponse<{ readonly accepted: true; readonly challengeId: string }>>;
  completeRecovery(input: RecoveryCompleteRequest): Promise<ApiResponse<{ readonly completed: true }>>;
  getProfile(): Promise<ApiResponse<PublicProfile>>;
  updateProfile(input: Partial<Pick<PublicProfile, "displayName" | "phoneE164" | "locale">>): Promise<ApiResponse<PublicProfile>>;
  getOrganization(organizationId: string): Promise<ApiResponse<OrganizationProfile>>;
  listOrganizationMembers(organizationId: string): Promise<ApiResponse<readonly OrganizationMember[]>>;
  inviteOrganizationMember(organizationId: string, email: string, role: OrganizationRole): Promise<ApiResponse<OrganizationMember>>;
  listSubscriptionPlans(): Promise<ApiResponse<readonly SubscriptionPlan[]>>;
  getSubscription(): Promise<ApiResponse<SubscriptionSummary>>;
}

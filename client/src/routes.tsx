import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { NotFoundPage, RouteErrorBoundary } from "./public/errors.tsx";
import { LandingPage } from "./public/landing.tsx";
import { LoadingState } from "./ui/states.tsx";
import { ThemeProvider } from "./ui/theme.tsx";

const StatusPage = lazy(() =>
  import("./public/status.tsx").then(({ StatusPage }) => ({ default: StatusPage })),
);
const AccountLayout = lazy(() => import("./auth/account-layout.tsx"));

const AuthForm = lazy(() =>
  import("./auth/pages.tsx").then(({ AuthForm }) => ({ default: AuthForm })),
);
const ForgotPassword = lazy(() =>
  import("./auth/recovery-pages.tsx").then(({ ForgotPasswordPage }) => ({
    default: ForgotPasswordPage,
  })),
);
const ResetPassword = lazy(() =>
  import("./auth/recovery-pages.tsx").then(({ ResetPasswordPage }) => ({
    default: ResetPasswordPage,
  })),
);
const RequireAccount = lazy(() =>
  import("./auth/pages.tsx").then(({ RequireAccount }) => ({ default: RequireAccount })),
);
const DashboardPage = lazy(() =>
  import("./workspace/dashboard.tsx").then(({ DashboardPage }) => ({ default: DashboardPage })),
);
const ProfilePage = lazy(() =>
  import("./workspace/profile.tsx").then(({ ProfilePage }) => ({ default: ProfilePage })),
);
const AnalyticsPage = lazy(() =>
  import("./analytics/pages.tsx").then(({ AnalyticsPage }) => ({ default: AnalyticsPage })),
);
const StrengthPage = lazy(() =>
  import("./analytics/pages.tsx").then(({ StrengthPage }) => ({ default: StrengthPage })),
);
const MusclesPage = lazy(() =>
  import("./analytics/pages.tsx").then(({ MusclesPage }) => ({ default: MusclesPage })),
);
const CalendarPage = lazy(() =>
  import("./analytics/pages.tsx").then(({ CalendarPage }) => ({ default: CalendarPage })),
);
const RecordsPage = lazy(() =>
  import("./analytics/records.tsx").then(({ RecordsPage }) => ({ default: RecordsPage })),
);
const TemplatesPage = lazy(() =>
  import("./planning/templates.tsx").then(({ TemplatesPage }) => ({ default: TemplatesPage })),
);
const TemplateEditorPage = lazy(() =>
  import("./planning/template-editor.tsx").then(({ TemplateEditorPage }) => ({
    default: TemplateEditorPage,
  })),
);
const GoalsPage = lazy(() =>
  import("./planning/goals.tsx").then(({ GoalsPage }) => ({ default: GoalsPage })),
);
const AchievementsPage = lazy(() =>
  import("./planning/goals.tsx").then(({ AchievementsPage }) => ({ default: AchievementsPage })),
);
const GoalEditorPage = lazy(() =>
  import("./planning/goal-editor.tsx").then(({ GoalEditorPage }) => ({ default: GoalEditorPage })),
);
const OnboardingPage = lazy(() =>
  import("./workspace/preferences.tsx").then(({ OnboardingPage }) => ({ default: OnboardingPage })),
);
const PreferencesPage = lazy(() =>
  import("./workspace/preferences.tsx").then(({ PreferencesPage }) => ({
    default: PreferencesPage,
  })),
);
const AppShell = lazy(() =>
  import("./workspace/shell.tsx").then(({ AppShell }) => ({ default: AppShell })),
);
const ExerciseLibrary = lazy(() =>
  import("./exercises/library.tsx").then(({ ExerciseLibrary }) => ({ default: ExerciseLibrary })),
);
const ExerciseDetail = lazy(() =>
  import("./exercises/detail.tsx").then(({ ExerciseDetail }) => ({ default: ExerciseDetail })),
);
const NewExercise = lazy(() =>
  import("./exercises/editor.tsx").then(({ NewExercise }) => ({ default: NewExercise })),
);
const EditExercise = lazy(() =>
  import("./exercises/editor.tsx").then(({ EditExercise }) => ({ default: EditExercise })),
);
const ExploreHub = lazy(() =>
  import("./learning/explore.tsx").then(({ ExploreHubPage }) => ({ default: ExploreHubPage })),
);
const SavedExercises = lazy(() =>
  import("./learning/saved.tsx").then(({ SavedExercisesPage }) => ({
    default: SavedExercisesPage,
  })),
);
const YogaLibrary = lazy(() =>
  import("./yoga/library.tsx").then(({ YogaLibraryPage }) => ({ default: YogaLibraryPage })),
);
const YogaRoutineDetail = lazy(() =>
  import("./yoga/routine-detail.tsx").then(({ YogaRoutineDetailPage }) => ({
    default: YogaRoutineDetailPage,
  })),
);
const GuidedYoga = lazy(() =>
  import("./yoga/guided.tsx").then(({ GuidedYogaPage }) => ({ default: GuidedYogaPage })),
);
const GuidedWorkout = lazy(() =>
  import("./workouts/guided.tsx").then(({ GuidedWorkoutPage }) => ({ default: GuidedWorkoutPage })),
);
const PlansExplorer = lazy(() =>
  import("./plans/pages.tsx").then(({ PlansExplorerPage }) => ({ default: PlansExplorerPage })),
);
const PlanDetail = lazy(() =>
  import("./plans/pages.tsx").then(({ PlanDetailPage }) => ({ default: PlanDetailPage })),
);
const AdminContent = lazy(() =>
  import("./admin/content.tsx").then(({ AdminContentPage }) => ({ default: AdminContentPage })),
);
const WorkoutHistory = lazy(() =>
  import("./workouts/pages.tsx").then(({ WorkoutHistoryPage }) => ({
    default: WorkoutHistoryPage,
  })),
);
const StartWorkout = lazy(() =>
  import("./workouts/pages.tsx").then(({ StartWorkoutPage }) => ({ default: StartWorkoutPage })),
);
const WorkoutDetail = lazy(() =>
  import("./workouts/pages.tsx").then(({ WorkoutDetailPage }) => ({ default: WorkoutDetailPage })),
);
const ActiveWorkout = lazy(() =>
  import("./workouts/editor.tsx").then(({ ActiveWorkoutPage }) => ({ default: ActiveWorkoutPage })),
);
const EditWorkout = lazy(() =>
  import("./workouts/editor.tsx").then(({ EditWorkoutPage }) => ({ default: EditWorkoutPage })),
);

export function AppRoutes() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <RouteErrorBoundary>
          <Suspense
            fallback={
              <div className="mx-auto max-w-lg px-4 py-10">
                <LoadingState />
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/status" element={<StatusPage />} />
              <Route element={<AccountLayout />}>
                <Route path="/login" element={<AuthForm key="login" registering={false} />} />
                <Route path="/register" element={<AuthForm key="register" registering />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/app" element={<RequireAccount />}>
                  <Route index element={<Navigate to="/app/dashboard" replace />} />
                  <Route path="onboarding" element={<OnboardingPage />} />
                  <Route element={<AppShell />}>
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="analytics">
                      <Route index element={<AnalyticsPage />} />
                      <Route path="strength" element={<StrengthPage />} />
                      <Route path="muscles" element={<MusclesPage />} />
                    </Route>
                    <Route path="calendar" element={<CalendarPage />} />
                    <Route path="records" element={<RecordsPage />} />
                    <Route path="templates">
                      <Route index element={<TemplatesPage />} />
                      <Route path="new" element={<TemplateEditorPage />} />
                      <Route path=":templateId" element={<TemplateEditorPage />} />
                    </Route>
                    <Route path="goals">
                      <Route index element={<GoalsPage />} />
                      <Route path="new" element={<GoalEditorPage />} />
                      <Route path=":goalId" element={<GoalEditorPage />} />
                    </Route>
                    <Route path="achievements" element={<AchievementsPage />} />
                    <Route path="plans">
                      <Route index element={<PlansExplorer />} />
                      <Route path=":planId" element={<PlanDetail />} />
                    </Route>
                    <Route path="admin/content" element={<AdminContent />} />
                    <Route path="explore">
                      <Route index element={<ExploreHub />} />
                      <Route path="saved" element={<SavedExercises />} />
                    </Route>
                    <Route path="yoga">
                      <Route index element={<YogaLibrary />} />
                      <Route path="routines/:routineKey" element={<YogaRoutineDetail />} />
                      <Route path="routines/:routineKey/practice" element={<GuidedYoga />} />
                    </Route>
                    <Route path="exercises">
                      <Route index element={<ExerciseLibrary />} />
                      <Route path="new" element={<NewExercise />} />
                      <Route path=":exerciseId" element={<ExerciseDetail />} />
                      <Route path=":exerciseId/edit" element={<EditExercise />} />
                    </Route>
                    <Route path="workouts">
                      <Route index element={<WorkoutHistory />} />
                      <Route path="start" element={<StartWorkout />} />
                      <Route path="active" element={<ActiveWorkout />} />
                      <Route path="active/guided" element={<GuidedWorkout />} />
                      <Route path=":workoutId" element={<WorkoutDetail />} />
                      <Route path=":workoutId/edit" element={<EditWorkout />} />
                    </Route>
                    <Route path="settings" element={<PreferencesPage />} />
                    <Route path="profile" element={<ProfilePage />} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </ThemeProvider>
    </BrowserRouter>
  );
}

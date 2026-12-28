import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { ForgotPasswordComponent } from './features/auth/forgot-password/forgot-password.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { ApplicationsComponent } from './features/dashboard/applications/applications.component';
import { AssistantComponent } from './features/dashboard/assistant/assistant.component';
import { CvComponent } from './features/dashboard/cv/cv.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { OverviewComponent } from './features/dashboard/overview/overview.component';
import { ProfileComponent } from './features/dashboard/profile/profile.component';
import { SavedJobsComponent } from './features/dashboard/saved-jobs/saved-jobs.component';
import { SettingsComponent } from './features/dashboard/settings/settings.component';
import { HomeComponent } from './features/home/pages/home/home.component';
import { JobDetailsComponent } from './features/jobs/job-details/job-details.component';
import { JobSearchComponent } from './features/jobs/job-search/job-search.component';
import { authGuard } from './guards/auth.guard';
import { unsavedGuard } from './guards/unsaved.guard';

const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'jobs', component: JobSearchComponent },
  { path: 'jobs/:id', component: JobDetailsComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard],
    children: [
      { path: '', component: OverviewComponent },
      { path: 'saved', component: SavedJobsComponent },
      { path: 'applications', component: ApplicationsComponent },
      { path: 'cv', component: CvComponent },
      { path: 'assistant', component: AssistantComponent },
      { path: 'profile', component: ProfileComponent, canDeactivate: [unsavedGuard] },
      { path: 'settings', component: SettingsComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      // Links such as /#opportunities scroll to their section, even when clicked twice.
      anchorScrolling: 'enabled',
      scrollPositionRestoration: 'enabled',
      onSameUrlNavigation: 'reload'
    })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}

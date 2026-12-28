import { DragDropModule } from '@angular/cdk/drag-drop';
import { APP_INITIALIZER, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { FooterComponent } from './components/footer/footer.component';
import { HeroShapesComponent } from './components/hero-shapes/hero-shapes.component';
import { JobCardComponent } from './components/job-card/job-card.component';
import { NavbarComponent } from './components/navbar/navbar.component';
import { SearchBarComponent } from './components/search-bar/search-bar.component';
import { ScoreRingComponent } from './components/score-ring/score-ring.component';
import { ForgotPasswordComponent } from './features/auth/forgot-password/forgot-password.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { ApplicationDetailsComponent } from './features/dashboard/applications/application-details/application-details.component';
import { ApplicationsSceneComponent } from './features/dashboard/applications/applications-scene.component';
import { ApplicationsComponent } from './features/dashboard/applications/applications.component';
import { AssistantChatComponent } from './features/dashboard/assistant/assistant-chat/assistant-chat.component';
import { AssistantOrbComponent } from './features/dashboard/assistant/assistant-orb.component';
import { AssistantComponent } from './features/dashboard/assistant/assistant.component';
import { CvAnalysisComponent } from './features/dashboard/assistant/cv-analysis/cv-analysis.component';
import { CvRewriteComponent } from './features/dashboard/assistant/cv-rewrite/cv-rewrite.component';
import { InterviewPracticeComponent } from './features/dashboard/assistant/interview-practice/interview-practice.component';
import { RecommendationsComponent } from './features/dashboard/assistant/recommendations/recommendations.component';
import { CareerRadarComponent } from './features/dashboard/career-radar/career-radar.component';
import { CvChecklistComponent } from './features/dashboard/cv-checklist/cv-checklist.component';
import { CvImproverComponent } from './features/dashboard/cv/cv-improver/cv-improver.component';
import { CvPreviewComponent } from './features/dashboard/cv/cv-preview/cv-preview.component';
import { CvSkillsComponent } from './features/dashboard/cv/cv-skills/cv-skills.component';
import { CvStageComponent } from './features/dashboard/cv/cv-stage/cv-stage.component';
import { CvComponent } from './features/dashboard/cv/cv.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { OverviewComponent } from './features/dashboard/overview/overview.component';
import { PreparationPanelComponent } from './features/dashboard/preparation-panel/preparation-panel.component';
import { ProfileCardComponent } from './features/dashboard/profile/profile-card.component';
import { ProfileComponent } from './features/dashboard/profile/profile.component';
import { ProfilePanelComponent } from './features/dashboard/profile-panel/profile-panel.component';
import { SavedJobsComponent } from './features/dashboard/saved-jobs/saved-jobs.component';
import { SettingsComponent } from './features/dashboard/settings/settings.component';
import { HomeComponent } from './features/home/pages/home/home.component';
import { JobDetailsComponent } from './features/jobs/job-details/job-details.component';
import { JobSearchComponent } from './features/jobs/job-search/job-search.component';
import { JobsMapComponent } from './features/jobs/jobs-map/jobs-map.component';
import { AiService } from './services/ai.service';
import { DemoAiService } from './services/demo-ai.service';
import { LanguageService } from './services/language.service';

export function createTranslateLoader(http: HttpClient): TranslateLoader {
  return new TranslateHttpLoader(http, 'assets/i18n/', '.json');
}

export function initLanguage(language: LanguageService) {
  return () => language.init();
}

@NgModule({
  declarations: [
    AppComponent,
    HomeComponent,
    HeroShapesComponent,
    NavbarComponent,
    FooterComponent,
    JobCardComponent,
    SearchBarComponent,
    LoginComponent,
    RegisterComponent,
    ForgotPasswordComponent,
    DashboardComponent,
    OverviewComponent,
    CareerRadarComponent,
    ProfilePanelComponent,
    PreparationPanelComponent,
    SavedJobsComponent,
    ApplicationsComponent,
    ApplicationsSceneComponent,
    ApplicationDetailsComponent,
    AssistantComponent,
    AssistantOrbComponent,
    AssistantChatComponent,
    CvAnalysisComponent,
    CvRewriteComponent,
    RecommendationsComponent,
    InterviewPracticeComponent,
    ProfileComponent,
    ProfileCardComponent,
    SettingsComponent,
    CvComponent,
    CvStageComponent,
    CvPreviewComponent,
    CvSkillsComponent,
    CvImproverComponent,
    CvChecklistComponent,
    ScoreRingComponent,
    JobSearchComponent,
    JobsMapComponent,
    JobDetailsComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    HttpClientModule,
    DragDropModule,
    TranslateModule.forRoot({
      loader: {
        provide: TranslateLoader,
        useFactory: createTranslateLoader,
        deps: [HttpClient]
      }
    })
  ],
  providers: [
    // A class that calls a server can replace DemoAiService later. The pages do not change.
    { provide: AiService, useClass: DemoAiService },
    // Loads the texts before the first page is shown.
    {
      provide: APP_INITIALIZER,
      useFactory: initLanguage,
      deps: [LanguageService],
      multi: true
    }
  ],
  bootstrap: [AppComponent]
})
export class AppModule {}

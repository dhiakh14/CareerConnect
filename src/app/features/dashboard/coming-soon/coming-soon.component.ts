import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Stands in for the dashboard pages of the next phases. The route gives the page name. */
@Component({
  selector: 'app-coming-soon',
  templateUrl: './coming-soon.component.html',
  styleUrls: ['../dashboard-pages.css']
})
export class ComingSoonComponent {
  constructor(public route: ActivatedRoute) {}
}

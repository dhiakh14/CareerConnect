import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-search-bar',
  templateUrl: './search-bar.component.html',
  styleUrls: ['./search-bar.component.css']
})
export class SearchBarComponent {
  @Input() term = '';
  @Output() termChange = new EventEmitter<string>();

  @Input() location = '';
  @Output() locationChange = new EventEmitter<string>();

  @Output() submitted = new EventEmitter<void>();
}

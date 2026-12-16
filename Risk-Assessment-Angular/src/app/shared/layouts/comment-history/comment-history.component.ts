import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommentEntry, parseCommentHistory } from '../../utils/comment-history.util';

// One Comment History look for every tab: heading, then a single box with the comments newest first.
@Component({
  selector: 'app-comment-history',
  templateUrl: './comment-history.component.html',
  styleUrls: ['./comment-history.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommentHistoryComponent {
  @Input() set history(value: string | string[] | null | undefined) {
    this.entries = parseCommentHistory(value);
  }
  @Input() isArabic: boolean = false;
  // Shown inside the box when there are no comments (leave empty to show only the heading)
  @Input() emptyText: string = '';

  entries: CommentEntry[] = [];
}

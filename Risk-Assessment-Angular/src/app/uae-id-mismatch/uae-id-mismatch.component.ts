import { Component, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { StorageService } from '../core/services/storage.service';
import { LoginService } from '../core/services/login.service';

/**
 * Shown when a UAE PASS user cannot be mapped to a portal account (email / UAE ID mismatch).
 * The landing page is rendered only as a blurred, non-clickable backdrop behind a popup that cannot be dismissed.
 */
@Component({
  selector: 'app-uae-id-mismatch',
  templateUrl: './uae-id-mismatch.component.html',
  styleUrls: ['./uae-id-mismatch.component.css']
})
export class UaeIdMismatchComponent {
  isArabic: boolean = false;
  // TODO: replace with the support email and the "update email" procedure link provided by the client
  supportEmail: string = 'diez_inspection@diez.ae';
  updateEmailLink: string = '#';

  // same menu as the landing page (Execution tab)
  executionList = [
    { value: 'User Profile', arabicValue: 'الملف الشخصي للمستخدم', img: '../../../assets/images/user-profile.svg', isActive: false },
    { value: 'Initiate Assessment', arabicValue: 'بدء التقييم', img: '../../../assets/images/initiate-assessment.svg', isActive: true },
    { value: 'Progress Tracker', arabicValue: 'متتبع التقدم', img: '../../../assets/images/progress-tracker.svg', isActive: false },
    { value: 'Resubmit Response', arabicValue: 'إعادة تسليم طلب التقييم', img: '../../../assets/images/resubmit-response.svg', isActive: false },
    { value: 'Historical Assessments', arabicValue: 'التقييمات السابقة', img: '../../../assets/images/historical-assessments.svg', isActive: false },
    { value: 'Inquiry', arabicValue: 'الإستفسارات', img: '../../../assets/images/report-issue.svg', isActive: false },
    { value: 'Archived Issues', arabicValue: 'الإستفسارات المؤرشفة', img: '../../../assets/images/archived-issues.svg', isActive: false },
    { value: 'Resources', arabicValue: 'الموارد', img: '../../../assets/images/resources.svg', isActive: false }
  ];

  constructor(private router: Router, private storageService: StorageService, private loginService: LoginService) {
    this.isArabic = !!this.storageService.getSessionStorageData('isArabic');
  }

  // the popup cannot be closed with Esc
  @HostListener('document:keydown', ['$event'])
  blockKeys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
    }
  }

  backToLogin() {
    try {
      sessionStorage.clear();
    } catch (e) { }
   // end the UAE Pass session too, then UAE Pass returns to the login page
    this.loginService.endUaePassSession();
  }
}

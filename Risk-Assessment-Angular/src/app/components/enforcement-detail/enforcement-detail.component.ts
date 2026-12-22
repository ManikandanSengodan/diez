import { Component, ElementRef, Input, OnInit, QueryList, ViewChildren, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup } from '@angular/forms';
import { forkJoin, from, Observable, of } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';
import { CommonService } from 'src/app/core/services/common.service';
import { StorageService } from 'src/app/core/services/storage.service';
import { EnforcementService } from 'src/app/core/services/enforcement.service';
import { ActionPlanService } from 'src/app/core/services/action-plan.service';
import { GlobalConstants } from 'src/app/shared/constants/global-constants';
import { saveBase64AsFile } from 'src/app/shared/utils/file-download.util';

@Component({
  selector: 'app-enforcement-detail',
  templateUrl: './enforcement-detail.component.html',
  styleUrls: ['./enforcement-detail.component.css']
})
export class EnforcementDetailComponent implements OnInit {

  isArabic!: boolean;
  @Input() enforcementList: any;
  form!: FormGroup;
  enforcementDetail: any[] = [];
  userData: any;
  enforcementId?: string;
  isHistorical?: string;
  // summary table under Inspection: action items summed across all enforcement cards
  actionItemSummary = { total: 0, remediated: 0 };
  // enforcement counts (all enforcements of the assessment in the response, before the active filter)
  enforcementCounts = { total: 0, active: 0, remediated: 0 };
  // header totals below Assessment Name
  totalAdministrativePenalties = 0;
  totalAppealedPenalties = 0;
  @ViewChildren('fileInputPerFile') fileInputs!: QueryList<ElementRef<HTMLInputElement>>;

  constructor(
    private router: Router,
    private storageService: StorageService,
    private commonService: CommonService,
    private fb: FormBuilder,
    private enforcementService: EnforcementService,
    private actionPlanService: ActionPlanService,
    private cd: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.isArabic = this.storageService.getSessionStorageData('isArabic');


    this.form = this.fb.group({
      enforcement: ['']
    });


    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras?.state as { enforcementId?: string, isHistorical?: boolean };

    this.enforcementId = state?.enforcementId ||
      history.state?.enforcementId ||
      this.storageService.getSessionStorageData('enforcementId');

    this.isHistorical = state?.isHistorical ||
      history.state?.isHistorical ||
      this.storageService.getSessionStorageData('isHistorical');

    this.fetchEnforcementDetails();

  }

  fetchEnforcementDetails() {
    // Ensure we have IDs before calling the API
    if (!this.enforcementId) {
      console.warn("Cannot fetch details: enforcementId is missing.");
      return;
    }

    const requestData = {
      enforcementId: this.enforcementId,
      isHistorical: this.isHistorical
    };

    // Determine which service method to use
    const fetchObservable = this.isHistorical
      ? this.enforcementService.fetchEnforcementHistoricalDetail(requestData)
      : this.enforcementService.fetchEnforcementDetail(requestData);

    fetchObservable.subscribe(
      (res) => {
        if (res?.data) {
          const decryptedData = this.commonService.decryptUsingAES256(res?.data);
          const allRecords = (Array.isArray(decryptedData) ? decryptedData : [decryptedData]).filter(Boolean);
          // One enforcement = one violation clause of the action plan (Warning 1/2/3 of it are its steps; a repeated
          // warning level keeps only its newest record). Counts and totals use every enforcement in the response
          // (any status), not only the cards on this page.
          const allGroups = this.groupByEnforcement(allRecords.map((item: any) => this.mapEnforcementRecord(item)));
          this.enforcementCounts = this.buildEnforcementCounts(allGroups);
          this.totalAdministrativePenalties = this.sumKeptRecords(allGroups, 'mde_fineamount');
          this.totalAppealedPenalties = this.sumKeptRecords(allGroups, 'mde_waivedoffamount');
          this.actionItemSummary = this.buildActionItemSummary(allGroups);

          if (this.isHistorical) {
            const historicalRecords = (Array.isArray(decryptedData) ? decryptedData : [decryptedData]).filter(Boolean)
              .map((item: any) => this.mapEnforcementRecord(item));
            this.enforcementDetail = JSON.parse(JSON.stringify(historicalRecords));
          } else if (Array.isArray(decryptedData)) {
            // Active page: Active (755020000), Draft shown as Pending (755020003) and Partially Paid (755020005)
            const ACTIVE_PAGE_STATUSES = [755020000, 755020003, 755020005];

            const filteredActiveRecords = decryptedData
              .filter(item => ACTIVE_PAGE_STATUSES.includes(Number(item.mde_enforcementstatus)))
              .map(item => this.mapEnforcementRecord(item));
            this.enforcementDetail = JSON.parse(JSON.stringify(filteredActiveRecords));
          }

          this.enforcementDetail = this.groupByEnforcement(this.enforcementDetail);
          this.initializeEnforcementUiState();
        }
      },
      (error: any) => {
        console.error('Error fetching enforcement detail', error);
      }
    );
  }

  // fetchEnforcementDetail / fetchEnforcementHistoricalDetail now return flat FetchXML aliases (e.g. "actionitem.mde_name").
  // Map them into the nested shape used by the template and submit/upload logic.
  // mapEnforcementRecord(item: any) {
  //   return {
  //     ...item,
  //     mde_AssessmentEntity: {
  //       ...item?.mde_AssessmentEntity,
  //       name: item?.['account.name'] ?? item?.mde_AssessmentEntity?.name,
  //       accountid: item?.['account.accountid'] ?? item?.mde_AssessmentEntity?.accountid
  //     },
  //     mde_assessmentaccount: {
  //       mde_name: item?.['assessment.mde_name']
  //     },
  //     mde_InspectionPlan: {
  //       ...item?.mde_InspectionPlan,
  //       mde_name: item?.['actionplan.mde_name'] ?? item?.mde_InspectionPlan?.mde_name,
  //       mde_actionplanid: item?.['actionplan.mde_actionplanid'] ?? item?.mde_InspectionPlan?.mde_actionplanid
  //     },
  //     mde_actionitem: {
  //       ...item?.mde_actionitem,
  //       mde_name: item?.['actionitem.mde_name'] ?? item?.mde_actionitem?.mde_name,
  //       mde_actionitemid: item?.['actionitem.mde_actionitemid'] ?? item?.mde_actionitem?.mde_actionitemid
  //     },
  //     mde_Violation: {
  //       ...item?.mde_Violation,
  //       mde_name: item?.['violation.mde_name'] ?? item?.mde_Violation?.mde_name,
  //       mde_violationsid: item?.['violation.mde_violationsid'] ?? item?.mde_Violation?.mde_violationsid,
  //       mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_Violation?.mde_clausenumber,
  //       mde_1stwarningfines: item?.['violation.mde_1stwarningfines'] ?? item?.mde_Violation?.mde_1stwarningfines,
  //       mde_2ndwarningremediationtimeframefines: item?.['violation.mde_2ndwarningremediationtimeframefines'] ?? item?.mde_Violation?.mde_2ndwarningremediationtimeframefines,
  //       mde_3rdwarningandsuspensionperiodfines: item?.['violation.mde_3rdwarningandsuspensionperiodfines'] ?? item?.mde_Violation?.mde_3rdwarningandsuspensionperiodfines
  //     }
  //   };
  // }
    mapEnforcementRecord(item: any) {
    return {
      ...item,
      mde_AssessmentEntity: {
        ...item?.mde_AssessmentEntity,
        name: item?.['account.name'] ?? item?.mde_AssessmentEntity?.name,
        accountid: item?.['account.accountid'] ?? item?.mde_AssessmentEntity?.accountid
      },
      mde_assessmentaccount: {
        mde_name: item?.['assessment.mde_name']
      },
      mde_InspectionPlan: {
        ...item?.mde_InspectionPlan,
        mde_name: item?.['actionplan.mde_name'] ?? item?.mde_InspectionPlan?.mde_name,
        mde_actionplanid: item?.['actionplan.mde_actionplanid'] ?? item?.mde_InspectionPlan?.mde_actionplanid
      },
      mde_actionitem: {
        ...item?.mde_actionitem,
        mde_name: item?.['actionitem.mde_name'] ?? item?.mde_actionitem?.mde_name,
        // CRM keeps the action item name in the description fields
        mde_actionitemdescription: item?.['actionitem.mde_actionitemdescription'] ?? item?.mde_actionitem?.mde_actionitemdescription,
        mde_actionitemdescriptionarabic: item?.['actionitem.mde_actionitemdescriptionarabic'] ?? item?.mde_actionitem?.mde_actionitemdescriptionarabic,
        mde_actionitemarabicname: item?.['actionitem.mde_actionitemarabicname'] ?? item?.mde_actionitem?.mde_actionitemarabicname,
        mde_actionitemid: item?.['actionitem.mde_actionitemid'] ?? item?.mde_actionitem?.mde_actionitemid,
        mde_clausenumberonactionitem: item?.['actionitem.mde_clausenumberonactionitem'] ?? item?.mde_actionitem?.mde_clausenumberonactionitem,
        mde_actionitemstatus: item?.['actionitem.mde_actionitemstatus'] ?? item?.mde_actionitem?.mde_actionitemstatus,
        mde_1stwarningdate: item?.['actionitem.mde_1stwarningdate'] ?? item?.mde_actionitem?.mde_1stwarningdate,
        mde_2ndwarningdate: item?.['actionitem.mde_2ndwarningdate'] ?? item?.mde_actionitem?.mde_2ndwarningdate,
        mde_3rdwarningdate: item?.['actionitem.mde_3rdwarningdate'] ?? item?.mde_actionitem?.mde_3rdwarningdate
      },
      mde_Violation: {
        ...item?.mde_Violation,
        mde_name: item?.['violation.mde_name'] ?? item?.mde_Violation?.mde_name,
        mde_arabicviolation: item?.['violation.mde_arabicviolation'] ?? item?.mde_Violation?.mde_arabicviolation,
        mde_clauses: item?.['violation.mde_clauses'] ?? item?.mde_Violation?.mde_clauses,
        mde_clauseinarabic: item?.['violation.mde_clauseinarabic'] ?? item?.mde_Violation?.mde_clauseinarabic,
        mde_violations: item?.['violation.mde_violations'] ?? item?.mde_Violation?.mde_violations,
        mde_identificationaspercd132arabic: item?.['violation.mde_identificationaspercd132arabic'] ?? item?.mde_Violation?.mde_identificationaspercd132arabic,
        mde_violationsid: item?.['violation.mde_violationsid'] ?? item?.mde_Violation?.mde_violationsid,
        mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_Violation?.mde_clausenumber,
        mde_1stwarningfines: item?.['violation.mde_1stwarningfines'] ?? item?.mde_Violation?.mde_1stwarningfines,
        mde_2ndwarningremediationtimeframefines: item?.['violation.mde_2ndwarningremediationtimeframefines'] ?? item?.mde_Violation?.mde_2ndwarningremediationtimeframefines,
        mde_3rdwarningandsuspensionperiodfines: item?.['violation.mde_3rdwarningandsuspensionperiodfines'] ?? item?.mde_Violation?.mde_3rdwarningandsuspensionperiodfines
      }
    };
  }

  // The API returns one row per enforcement record x action item of the action plan, and an enforcement
  // record exists for each warning level (Warning 1/2/3) of a clause. So:
  //  1. keep only the action items whose clause number matches the enforcement's clause number
  //  2. group by clause: one card per enforcement (violation clause), listing its action items once each
  //  3. inside a card, a warning level that appears more than once keeps only its newest record (createdon)
  //  4. the card shows the highest warning level reached, with Warning 1/2/3 built from the action item dates
  groupByEnforcement(records: any[]) {
    const clean = (v: any) => (v === null || v === undefined) ? '' : String(v).trim();
    const warningLevel = (rec: any) => Number(String(rec?.mde_name || '').replace(/\D/g, '')) || 0;
    const createdOn = (rec: any) => new Date(rec?.createdon).getTime() || 0;

    const groups = new Map<string, any[]>();
    (records || []).forEach((rec: any) => {
      const enforcementClause = clean(rec?.mde_Violation?.mde_clausenumber ?? rec?.['violation.mde_clausenumber']);
      const actionItemClause = clean(rec?.mde_actionitem?.mde_clausenumberonactionitem ?? rec?.['actionitem.mde_clausenumberonactionitem']);

      // action item belongs to another clause -> not part of this enforcement
      if (enforcementClause && actionItemClause && enforcementClause !== actionItemClause) return;

      const violationId = clean(rec?.mde_Violation?.mde_violationsid ?? rec?.['violation.mde_violationsid']);
      const key = (violationId || enforcementClause) ? violationId + '|' + enforcementClause : (rec?.mde_enforcementid || 'single');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(rec);
    });

    const grouped: any[] = [];
    groups.forEach((rows: any[]) => {
      // newest record per warning level
      const newestByLevel = new Map<number, any>();
      rows.forEach((rec: any) => {
        const level = warningLevel(rec);
        const current = newestByLevel.get(level);
        if (!current || createdOn(rec) >= createdOn(current)) newestByLevel.set(level, rec);
      });
      const kept = Array.from(newestByLevel.values());
      const current = kept.reduce((best: any, rec: any) => warningLevel(rec) >= warningLevel(best) ? rec : best, kept[0]);

      const card: any = { ...current, actionItems: [], enforcementRefs: [], keptRecords: [] };

      // keep every kept enforcement record of this card so submit/upload reach all of them
      kept.forEach((rec: any) => {
        const enfId = rec?.mde_enforcementid;
        if (enfId && !card.enforcementRefs.some((r: any) => r.id === enfId)) {
          card.enforcementRefs.push({ id: enfId, mde_comment: rec?.mde_comment || '' });
        }
        if (!card.keptRecords.some((r: any) => r?.mde_enforcementid === enfId)) card.keptRecords.push(rec);
      });

      rows.forEach((rec: any) => {
        const actionItem = {
          ...rec?.mde_actionitem,
          mde_name: rec?.['actionitem.mde_name'] ?? rec?.mde_actionitem?.mde_name,
          // CRM keeps the action item name in the description fields
          mde_actionitemdescription: rec?.['actionitem.mde_actionitemdescription'] ?? rec?.mde_actionitem?.mde_actionitemdescription,
          mde_actionitemdescriptionarabic: rec?.['actionitem.mde_actionitemdescriptionarabic'] ?? rec?.mde_actionitem?.mde_actionitemdescriptionarabic,
          mde_actionitemid: rec?.['actionitem.mde_actionitemid'] ?? rec?.mde_actionitem?.mde_actionitemid,
          mde_2ndwarningdate: rec?.['actionitem.mde_2ndwarningdate'] ?? rec?.mde_actionitem?.mde_2ndwarningdate,
          mde_3rdwarningdate: rec?.['actionitem.mde_3rdwarningdate'] ?? rec?.mde_actionitem?.mde_3rdwarningdate,
          enforcementName: current?.mde_name,
          mde_actionitemarabicname: rec?.['actionitem.mde_actionitemarabicname'] ?? rec?.mde_actionitem?.mde_actionitemarabicname,
        };
        const alreadyAdded = card.actionItems.some((x: any) =>
          x.mde_actionitemid ? x.mde_actionitemid === actionItem.mde_actionitemid : x.mde_name === actionItem.mde_name);
        if ((actionItem.mde_name || actionItem.mde_actionitemid) && !alreadyAdded) {
          card.actionItems.push(actionItem);
        }
      });
      grouped.push(card);
    });
    return grouped;
  }

  // 1 -> I, 2 -> II, ... used for the action item circles
  // Action items of one enforcement card; lists longer than ACTION_ITEMS_VISIBLE show a "Show more" toggle
  readonly ACTION_ITEMS_VISIBLE = 5;

  getActionItemsList(enforcement: any): any[] {
    return enforcement?.actionItems?.length ? enforcement.actionItems : [enforcement?.mde_actionitem];
  }

  getVisibleActionItems(enforcement: any): any[] {
    const list = this.getActionItemsList(enforcement);
    return enforcement?.showAllActionItems ? list : list.slice(0, this.ACTION_ITEMS_VISIBLE);
  }

  toRoman(num: number): string {
    const map: [number, string][] = [
      [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
      [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];
    let n = Math.floor(num);
    if (!n || n < 1) return '';
    let result = '';
    for (const [value, numeral] of map) {
      while (n >= value) {
        result += numeral;
        n -= value;
      }
    }
    return result;
  }

  // Warning1 -> action item's 2nd warning date, Warning2 -> 3rd warning date, otherwise none
  getNextWarningDate(enf: any, actionItem: any) {
    const warning = actionItem?.enforcementName || enf?.mde_name;
    if (warning === 'Warning1') return actionItem?.mde_2ndwarningdate;
    if (warning === 'Warning2') return actionItem?.mde_3rdwarningdate;
    return null;
  }

  // Action item status Under Review (755020002) = already submitted, same rule as the action item detail page
  isActionItemUnderReview(actionItem: any): boolean {
    const UNDER_REVIEW_STATUS = 755020002;
    return Number(actionItem?.mde_actionitemstatus) === UNDER_REVIEW_STATUS;
  }

  // "Click here to resolve" is shown only for action items the client can work on in Action Items:
  // pending ones (In Progress, Pending, Warning 1-3, Suspension, strike off) and returned ones (Return By Inspector).
  canResolveActionItem(actionItem: any): boolean {
    const code = Number(actionItem?.mde_actionitemstatus);
    return GlobalConstants.PENDING_ACTION_ITEM_STATUS_CODES.includes(code) ||
      code === GlobalConstants.ACTION_ITEM_STATUS_CODES.RETURNED_BY_INSPECTOR;
  }

  isActionItemReturned(actionItem: any): boolean {
    return Number(actionItem?.mde_actionitemstatus) === GlobalConstants.ACTION_ITEM_STATUS_CODES.RETURNED_BY_INSPECTOR;
  }

  // Total / remediated action items, counted once per unique action item (an item can appear under
  // several enforcement cards, e.g. Warning 1/2/3 of the same clause).
  // Remediated = action item status Under Review (755020002).
  buildActionItemSummary(enforcements: any[]) {
    const all = new Set<string>();
    const remediated = new Set<string>();
    (enforcements || []).forEach((enf: any) => {
      (enf?.actionItems || []).forEach((ai: any) => {
        const key = ai?.mde_actionitemid || ai?.mde_name;
        if (!key) return;
        all.add(key);
        if (this.isActionItemUnderReview(ai)) remediated.add(key);
      });
    });
    return { total: all.size, remediated: remediated.size };
  }

  // Active = Active (755020000) / Draft-Pending (755020003) / Partially Paid (755020005).
  // Remediated = any other status (Closed, Cancelled, Paid, Void, ...). Counted once per enforcement (grouped card),
  // using the status of the highest warning level reached.
  buildEnforcementCounts(groups: any[]) {
    const ACTIVE_STATUSES = [755020000, 755020003, 755020005];
    let active = 0;
    let remediated = 0;
    (groups || []).forEach((group: any) => {
      if (ACTIVE_STATUSES.includes(Number(group?.mde_enforcementstatus))) active++;
      else remediated++;
    });
    return { total: active + remediated, active, remediated };
  }

  // Sum of an amount field (mde_fineamount / mde_waivedoffamount) over the kept record of each warning level
  sumKeptRecords(groups: any[], field: string) {
    const seen = new Set<string>();
    let total = 0;
    (groups || []).forEach((group: any) => {
      (group?.keptRecords || []).forEach((rec: any) => {
        const id = rec?.mde_enforcementid;
        if (!id || seen.has(id)) return;
        seen.add(id);
        total += Number(rec?.[field]) || 0;
      });
    });
    return total;
  }

  // Action item status Closed (755020004): accepted by the inspector
  isActionItemClosed(actionItem: any): boolean {
    return Number(actionItem?.mde_actionitemstatus) === 755020004;
  }

  // "Remediation Action Items Status" in the violation block comes from the card's action items, not from the CRM
  // enforcement status. Done = Closed or Under Review; every other status (incl. Returned by Inspector) = Pending.
  //  - no Pending items, any Under Review  -> Under Review
  //  - no Pending items, all Closed        -> Closed
  //  - some Pending, some done             -> In Progress
  //  - all Pending                         -> Pending
  //  - no action items                     -> -
  getActionItemBasedStatus(enforcement: any): string {
    const items = (enforcement?.actionItems || []).filter((ai: any) => ai?.mde_actionitemid || ai?.mde_name);
    if (!items.length) return '-';
    const underReview = items.filter((ai: any) => this.isActionItemUnderReview(ai)).length;
    const closed = items.filter((ai: any) => this.isActionItemClosed(ai)).length;
    const pending = items.length - underReview - closed;
    if (pending === 0) {
      return underReview > 0
        ? (this.isArabic ? 'قيد المراجعة' : 'Under Review')
        : (this.isArabic ? 'مغلق' : 'Closed');
    }
    if (underReview + closed > 0) return this.isArabic ? 'قيد التنفيذ' : 'In Progress';
    return this.isArabic ? 'قيد الانتظار' : 'Pending';
  }

  // Enforcement status code -> text (same mapping as the historical enforcement page)
  getEnforcementStatusText(code: number) {
    const statuses: { [key: number]: { en: string, ar: string } } = {
      755020000: { en: 'Active', ar: 'نشط' },
      755020001: { en: 'Closed', ar: 'مغلق' },
      755020002: { en: 'Cancelled', ar: 'ملغى' },
      755020003: { en: 'Pending', ar: 'قيد الانتظار' }, // Draft is shown as Pending
      755020004: { en: 'Paid', ar: 'مدفوع' },
      755020005: { en: 'Partially Paid', ar: 'مدفوع جزئياً' },
      755020006: { en: 'Void', ar: 'باطل' }
    };
    const status = statuses[code];
    if (!status) return '-';
    return this.isArabic ? status.ar : status.en;
  }

  // Warning 1 / 2 / 3 columns. A warning is "Issued" up to the enforcement's current level (mde_name = WarningN).
  // Dates come from the card's first action item.
  buildWarnings(enf: any) {
    const actionItem = enf?.actionItems?.[0] ?? enf?.mde_actionitem;
    const currentLevel = Number(String(enf?.mde_name || '').replace(/\D/g, '')) || 0;
    const remediationStatus = this.getEnforcementStatusText(enf?.mde_enforcementstatus);
    const addDays = (value: any, days: number) => {
      if (!value) return null;
      const d = new Date(value);
      if (isNaN(d.getTime())) return null;
      d.setDate(d.getDate() + days);
      return d;
    };

    const levels = [
      {
        level: 1,
        titleEn: 'Warning 1', titleAr: 'الإنذار الأول',
        penaltyAmount: Number(enf?.mde_Violation?.mde_1stwarningfines) || 0, // empty in CRM = 0
        issuedDate: actionItem?.mde_1stwarningdate,
        remediationDeadline: addDays(actionItem?.mde_2ndwarningdate, -1), // day before Warning 2
        appealApplicable: true,
        nextActionEn: 'Warning 2', nextActionAr: 'الإنذار الثاني'
      },
      {
        level: 2,
        titleEn: 'Warning 2', titleAr: 'الإنذار الثاني',
        penaltyAmount: enf?.mde_Violation?.mde_2ndwarningremediationtimeframefines,
        issuedDate: actionItem?.mde_2ndwarningdate,
        remediationDeadline: addDays(actionItem?.mde_3rdwarningdate, -1), // day before Warning 3
        appealApplicable: true,
        nextActionEn: 'Warning 3', nextActionAr: 'الإنذار الثالث'
      },
      {
        level: 3,
        titleEn: 'Warning 3', titleAr: 'الإنذار الثالث',
        penaltyAmount: enf?.mde_Violation?.mde_3rdwarningandsuspensionperiodfines,
        issuedDate: actionItem?.mde_3rdwarningdate,
        remediationDeadline: null, // Strike Off
        appealApplicable: true,
        nextActionEn: 'Strike Off', nextActionAr: 'الشطب'
      }
    ];

    return levels.map(w => ({
      ...w,
      isIssued: w.level <= currentLevel,
      isCurrent: w.level === currentLevel, // the warning the enforcement is on now (red badge)
      // Warning 1 with no penalty (0 / empty) has nothing to invoice
      remediationStatus: (w.level === 1 && !(Number(w.penaltyAmount) > 0))
        ? (this.isArabic ? 'غير منطبق' : 'Not Applicable')
        : remediationStatus,
      appealDeadline: w.appealApplicable ? addDays(w.issuedDate, 30) : null
    }));
  }

  // "Click here to resolve" is shown only for Active (755020000), Draft (755020003) and Partially Paid (755020005)
  canResolveInActionItems(enforcement: any): boolean {
    const RESOLVABLE_STATUSES = [755020000, 755020003, 755020005];
    return RESOLVABLE_STATUSES.includes(Number(enforcement?.mde_enforcementstatus));
  }

  // "Click here to resolve in Action Items": open the action plan of this enforcement in Action Items.
  // A returned (Return By Inspector) action item opens Resubmit Action Plans; every other item opens Pending Action Plans.
  // The plan is stored as 'selectedPlan' and its details page is opened, like picking it in the list.
  openActionItem(enforcement: any, event: Event, actionItem?: any) {
    event.preventDefault();
    const actionPlanId = enforcement?.mde_InspectionPlan?.mde_actionplanid;
    const userDetails = this.storageService.getSessionStorageData('userDetails');
    const isReturned = this.isActionItemReturned(actionItem);
    const notFoundMsg = this.isArabic
      ? (isReturned ? 'لم يتم العثور على بند الإجراء ضمن بنود الإجراءات المرفوضة.' : 'لم يتم العثور على بند الإجراء ضمن بنود الإجراءات قيد الانتظار.')
      : (isReturned ? 'This action item was not found in Resubmit Action Plans.' : 'This action item was not found in Pending Action Plans.');

    if (!actionPlanId) {
      alert(notFoundMsg);
      return;
    }

    const rqstBody = isReturned
      ? { assessmentUnitGuid: userDetails?.assessmentUnitValue, isRejected: true }
      : { assessmentUnitGuid: userDetails?.assessmentUnitValue, isPending: true };
    const request$ = isReturned
      ? this.actionPlanService.getRejectedActionPlans(rqstBody)
      : this.actionPlanService.getPendingActionPlans(rqstBody);

    request$.subscribe((res: any) => {
      const resp = res?.data ? this.commonService.decryptUsingAES256(res.data) : null;
      const plan = (resp?.actionPlans || []).find((p: any) => p?.actionPlanId == actionPlanId);
      if (!plan) {
        alert(notFoundMsg);
        return;
      }
      this.storageService.setSessionStorageData('selectedPlan', plan);
      this.router.navigate(['executor-dashboard/action-items/' + (isReturned ? 'rejected' : 'pending') + '/details'], { queryParams: {} });
    }, (error: any) => console.error('Error fetching action plans', error));
  }

  // Add small UI state for each row
  initializeEnforcementUiState() {
    this.enforcementDetail = (this.enforcementDetail || []).map((enf: any) => {
      enf.comments = enf.comments || '';
      enf.disableSubmit = false;
      // you may have a status property to decide this — adjust accordingly
      enf.isSubmitted = enf.mde_status === 'Submitted' || enf.isSubmitted || false;
      enf.showError = false;
      enf.fetchedDocuments = []; // Array to store documents for this specific enforcement item
      enf.showDocuments = false;
      enf.showAllActionItems = false;
      enf.warnings = this.buildWarnings(enf);
      return enf;
    });
  }

  // Comment handling
  onEnforcementCommentChange(event: any, idx: number) {
    const value = (event.target && event.target.value) || event;
    this.enforcementDetail[idx].comments = value;
  }

  onEnforcementKeyup(event: any, idx: number) {
    const value = (event.target && event.target.value) || '';
    this.checkEnforcementError(this.enforcementDetail[idx], value);
  }

  onDeleteNewFile(enforcementIndex: number, fileIndex: number) {
    const enforcement = this.enforcementDetail[enforcementIndex];
    if (!enforcement?.attachedFiles || !enforcement?.fileNames) return;

    enforcement.attachedFiles.splice(fileIndex, 1);
    enforcement.fileNames.splice(fileIndex, 1);

    // Trigger change detection with new array references if needed
    enforcement.attachedFiles = [...enforcement.attachedFiles];
    enforcement.fileNames = [...enforcement.fileNames];
  }

  checkEnforcementError(enf: any, value: string) {
    enf.showError = !(value && value.length > 0);
  }

  submitEnforcementCheck(enf: any, idx: number) {
    this.checkEnforcementError(enf, enf?.comments);
    if (!enf.showError) {
      // For minimal change we submit directly; if you want a confirmation dialog, insert it here.
      this.submitEnforcement(enf, idx);

    }
  }

  submitEnforcement(enf: any, idx: number) {
    enf.disableSubmit = true;

    const now = new Date();
    const dateString = `${now.getDate()}.${now.getMonth() + 1}.${now.getFullYear()}`;
    const userName = `${this.userData?.firstname || ''} ${this.userData?.lastname || ''}`.trim();
    const userComment = `${enf.comments}`;

    const conversationHistory = (enf.mde_comment || '') ?
      enf.mde_comment + '\n' + userComment :
      userComment;

    const enforcementRefs: any[] = enf.enforcementRefs?.length
      ? enf.enforcementRefs
      : [{ id: enf.mde_enforcementid || enf.enforcementId || enf.id, mde_comment: enf.mde_comment || '' }];

    const save$ = forkJoin(enforcementRefs.map((ref: any) => {
      const enforcementRqstBody: any = {
        enforcementId: ref.id,
        comments: enf.comments,
        commentHistory: ref.mde_comment ? ref.mde_comment + '\n' + userComment : userComment,
        actualCompletionDate: new Date()
      };
      return this.enforcementService.saveEnforcement ?
        this.enforcementService.saveEnforcement(enforcementRqstBody) : of({ data: null });
    }));

    if (!enf.attachedFiles || enf.attachedFiles.length === 0) {
      // No files to upload; proceed with save only
      save$.subscribe(() => {
        enf.disableSubmit = false;
        this.postSubmitCleanup(enf, conversationHistory);
      }, err => {
        enf.disableSubmit = false;
        console.error(err);
      });
      return;
    }

    this.showUploadPopup();
    this.updateUploadProgress(0);
    const totalFiles = enf.attachedFiles.length * enforcementRefs.length;
    let uploadedFiles = 0;
    // One upload per file per enforcement record in this card
    const uploadObservables: Observable<any>[] = enf.attachedFiles.map((file: File) => {
      // Convert the Promise<string> returned by fileToBase64 into Observable<string>
      return from(this.commonService.fileToBase64(file) as Promise<string>).pipe(
        switchMap((base64Data: string) => forkJoin(enforcementRefs.map((ref: any) => {
          const attachmentRqstBody = {
            subjectId: ref.id,
            filename: file.name,
            responseguid: ref.id,
            // CRM needs only the base64 content, without the "data:<type>;base64," prefix
            documentBody: base64Data?.split(',')[1],
            notesType: 'enforcement'
          };
          return this.enforcementService.uploadFileToServer(attachmentRqstBody).pipe(
            tap(() => {
              uploadedFiles++;
              const percentDone = Math.round((uploadedFiles / totalFiles) * 100);
              this.updateUploadProgress(percentDone);
            })
          );
        })))
      );
    });

    // Run save and uploads in parallel, wait for all to complete
    forkJoin([save$, forkJoin(uploadObservables)]).subscribe(() => {
      enf.disableSubmit = false;
      this.postSubmitCleanup(enf, conversationHistory);
      this.hideUploadPopup();

    }, error => {
      enf.disableSubmit = false;
      this.hideUploadPopup();
      console.error('Error in submit or upload:', error);
    });
  }

  postSubmitCleanup(enf: any, conversationHistory: string) {
    enf.isSubmitted = true;
    enf.comments = '';
    enf.mde_actionitem = enf.mde_actionitem || {};
    enf.mde_actionitem.mde_actionitemcommenthistory = conversationHistory;
    this.fetchEnforcementDetails();
  }

  onListItemClick(selectedItemIdx: number) {
    this.enforcementList.forEach((v: any, i: number) => {
      v.isActive = i === selectedItemIdx;
    });

    if (this.enforcementList[selectedItemIdx].link !== '') {
      const path = 'executor-dashboard/' + this.enforcementList[selectedItemIdx].link;
      this.router.navigate([path]);
    }
  }
  toggleDocuments(enf: any): void {
    enf.showDocuments = !enf.showDocuments;

    // If we are opening the section, and documents haven't been fetched, fetch them.
    if (enf.showDocuments && enf.fetchedDocuments.length === 0) {
      this.fetchEnforcementDocuments(enf);
    }
  }

  // Fetch the documents of every enforcement record of this card (its Warning 1/2/3 records)
  fetchEnforcementDocuments(enf: any): void {
    // Clear any old documents immediately to prevent flickering
    enf.fetchedDocuments = [];

    const enforcementIds: string[] = enf.enforcementRefs?.length
      ? enf.enforcementRefs.map((ref: any) => ref.id)
      : [enf.mde_enforcementid || enf.enforcementId || enf.id].filter(Boolean);

    if (!enforcementIds.length) {
      console.warn('Enforcement ID is missing for document fetch.');
      return;
    }

    forkJoin(enforcementIds.map((id: string) => this.enforcementService.fetchAppealDocuments(id).pipe(
      switchMap((res: any) => {
        const encrypted = res?.body?.data ?? res?.data ?? null;
        if (!encrypted) return of([]);
        const decrypted = this.commonService.decryptUsingAES256(encrypted);
        return of(Array.isArray(decrypted) ? decrypted : [decrypted]);
      })
    ))).subscribe({
      next: (results: any[][]) => {
        // Add 'isExisting' flag to each document to mark as from backend
        enf.fetchedDocuments = results.reduce((all: any[], documents: any[], idx: number) =>
            all.concat((documents || []).filter(Boolean).map((doc: any) => ({ ...doc, ownerEnforcementId: enforcementIds[idx] }))), [])
          .filter(Boolean)
          .map((doc: any) => ({ ...doc, isExisting: true }));
      },
      error: (err) => {
        console.error('Error fetching enforcement documents', err);
        enf.fetchedDocuments = [];
      }
    });
  }
  // Download one saved document of this enforcement
  downloadDocument(document: any): void {
    if (!document?.annotationid || !document?.ownerEnforcementId) return;
    this.enforcementService.downloadAppealDocument(document.ownerEnforcementId, document.annotationid).subscribe({
      next: (res: any) => {
        const encrypted = res?.body?.data ?? res?.data ?? null;
        const decrypted = encrypted ? this.commonService.decryptUsingAES256(encrypted) : null;
        const found = Array.isArray(decrypted) ? decrypted[0] : decrypted;
        if (!found?.documentbody || !saveBase64AsFile(found.documentbody, found.mimetype, found.filename || document.filename)) {
          alert(this.isArabic ? 'تعذّر تنزيل الملف' : 'Unable to download the file');
        }
      },
      error: () => alert(this.isArabic ? 'تعذّر تنزيل الملف' : 'Unable to download the file')
    });
  }

  // When multiple files selected, append them
  onEnforcementFileSelected(event: any, enforcementIndex: number) {
    const selectedFiles: FileList = event.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    const enforcement = this.enforcementDetail[enforcementIndex];

    if (!enforcement.fileNames) enforcement.fileNames = [];
    if (!enforcement.attachedFiles) enforcement.attachedFiles = [];

    const MAX_NEW_FILES = 10;
    const MAX_TOTAL_SIZE = 20 * 1024 * 1024; // 20 MB

    const filesArr = Array.from(selectedFiles);

    // Count only new files (assuming enforcement.attachedFiles only contains new files)
    const currentNewFilesCount = enforcement.attachedFiles.length;

    // Check max files count including new selections
    if (currentNewFilesCount + filesArr.length > MAX_NEW_FILES) {
      event.target.value = '';
      return !this.isArabic ? alert('You can only attach up to 10 new files.') : alert('يمكنك إرفاق ما يصل إلى 10 ملفات جديدة فقط.');
    }

    // Calculate total size of newly selected files ONLY
    const newFilesTotalSize = filesArr.reduce((acc, f) => acc + f.size, 0);

    if (newFilesTotalSize > MAX_TOTAL_SIZE) {
      event.target.value = '';
      return !this.isArabic ? alert('Total size of newly selected files exceeds the 20 MB limit. Please select fewer or smaller files.') : alert('يجب ألا يتجاوز الحجم الإجمالي لجميع الملفات المضافة حديثًا 20 ميجابايت.');
    }

    for (let i = 0; i < filesArr.length; i++) {
      const file = filesArr[i];
      enforcement.fileNames.push(file.name);
      enforcement.attachedFiles.push(file);
    }

    // Clear the input so same file can be selected again if needed
    event.target.value = '';
  }

  // Replace single file at enforcementIndex and fileIndex
  onEnforcementSingleFileReplace(event: Event, enforcementIndex: number, fileIndex: number) {

    const inputEl = event.target as HTMLInputElement;

    if (!inputEl.files || inputEl.files.length === 0) {
      console.log('[onEnforcementSingleFileReplace] No files selected');
      return;
    }

    const file = inputEl.files[0];

    const enforcement = this.enforcementDetail[enforcementIndex];

    enforcement.fileNames[fileIndex] = file.name;
    enforcement.attachedFiles[fileIndex] = file;

    // Reset input so same file can be reselected again
    inputEl.value = '';

    enforcement.fileNames = [...enforcement.fileNames];
    enforcement.attachedFiles = [...enforcement.attachedFiles];

  }

  // Trigger hidden input file click to replace a specific file
  private isTriggeringFileInput = false;

  triggerFileInputForIndex(enforcementIndex: number, fileIndex: number) {
    if (this.isTriggeringFileInput) {
      console.log('Already triggering file input, skipping to prevent duplicate open');
      return;
    }
    this.isTriggeringFileInput = true;

    const inputId = `fileInput_${enforcementIndex}_${fileIndex}`;
    const inputElem = document.getElementById(inputId) as HTMLElement;
    if (inputElem) {
      inputElem.click();
    }
    // Reset the flag after a short delay to allow new triggers later
    setTimeout(() => {
      this.isTriggeringFileInput = false;
    }, 500); // 500 ms delay, adjust as needed
  }
  // Show popup and reset progress
  showUploadPopup() {
    const overlay = document.querySelector('.upload-overlay') as HTMLElement;

    const popup = document.getElementById('uploadPopup');
    const progressBar = document.getElementById('uploadProgressBar') as HTMLProgressElement;
    const progressPercent = document.getElementById('progressPercent');

    if (popup && progressBar && progressPercent) {
      popup.style.display = 'block';
      progressBar.value = 0;
      progressPercent.textContent = '0%';
    }
    if (overlay) overlay.style.display = 'block';

  }

  // Update progress
  updateUploadProgress(percent: number) {
    // console.log('updateUploadProgress called with percent:', percent);  // <-- DEBUG 

    const progressBar = document.getElementById('uploadProgressBar') as HTMLProgressElement;
    const progressPercent = document.getElementById('progressPercent');


    if (progressBar && progressPercent) {
      progressBar.value = percent;
      progressPercent.textContent = `${percent}%`;
      this.cd.detectChanges();

    }
  }

  // Hide popup
  hideUploadPopup() {
    const popup = document.getElementById('uploadPopup');
    if (popup) {
      popup.style.display = 'none';
    }
    const overlay = document.querySelector('.upload-overlay') as HTMLElement;
    if (overlay) overlay.style.display = 'none';
  }
}


import { Component, Input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonService } from 'src/app/core/services/common.service';
import { StorageService } from 'src/app/core/services/storage.service';
import { FormBuilder, FormGroup } from '@angular/forms';
import { FinesService } from 'src/app/core/services/fines.service';

@Component({
  selector: 'app-fines-detail',
  templateUrl: './fines-detail.component.html',
  styleUrls: ['./fines-detail.component.css']
})
export class FinesDetailComponent implements OnInit {

  isArabic!: boolean;
  @Input() finesList: any;
  userData: any;
  form!: FormGroup;
  finesDetail: any[] = [];
  finesId?: string;  
  totalFines: number = 0;
  finesHistorical?: boolean;
  calculatedFinesDetail: any[] = [];

  constructor(private router: Router, private storageService: StorageService,
    private commonService: CommonService,
    private fb: FormBuilder,
    private finesService: FinesService
  ) { }

  ngOnInit(): void {
    this.isArabic = this.storageService.getSessionStorageData('isArabic');
    this.finesHistorical = this.storageService.getSessionStorageData('finesHistorical');
    this.form = this.fb.group({
      fines: ['']
    });

   
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras?.state as { finesId?: string, finesHistorical?: boolean  };
    this.finesId = state?.finesId || 
    history.state?.finesId || 
    this.storageService.getSessionStorageData('finesId');

    this.finesHistorical = state?.finesHistorical || 
    history.state?.finesHistorical || 
    this.storageService.getSessionStorageData('finesHistorical');

    // prepare API payload
    const requestData = {
      finesId: this.finesId,
      finesHistorical: this.finesHistorical
    };
    if(this.finesHistorical){
      this.finesService.fetchFinesHistoricalDetail(requestData).subscribe(
      (res) => {
        if (res?.data) {
          const decryptedData = this.commonService.decryptUsingAES256(res?.data);
          const historicalRows = (Array.isArray(decryptedData) ? decryptedData : [decryptedData]).filter(Boolean)
            .map((item: any) => this.mapFineRecord(item));
          this.finesDetail = JSON.parse(JSON.stringify(this.groupByEnforcement(historicalRows)));
          this.calculatedFinesDetail = this.buildCalculatedFines(this.finesDetail);
          // Calculate total fines here
          const finesObj = this.finesDetail?.[0]?.mde_Violation;
          if (finesObj) {
            this.totalFines =
              (Number(finesObj.mde_1stwarningfines) || 0) +
              (Number(finesObj.mde_2ndwarningremediationtimeframefines) || 0) +
              (Number(finesObj.mde_3rdwarningandsuspensionperiodfines) || 0);
          }
        }
      },
      (error: any) => {
        console.error('Error fetching fines detail', error);
      }
    );
    }else{
      this.finesService.fetchFinesDetail(requestData).subscribe(
      (res) => {
        if (res?.data) {
          const decryptedData = this.commonService.decryptUsingAES256(res?.data);
          const ACTIVE_STATUS_CODE = 755020000;
          const DRAFT_STATUS_CODE = 755020003; 

          const filteredActiveRecords = decryptedData.filter((item: { mde_enforcementstatus: number; }) => 
            item.mde_enforcementstatus === ACTIVE_STATUS_CODE || 
            item.mde_enforcementstatus === DRAFT_STATUS_CODE
          ).map((item: any) => this.mapFineRecord(item));
          // one card per enforcement (rows of the same enforcement only differ by action item)
          this.finesDetail = JSON.parse(JSON.stringify(this.groupByEnforcement(filteredActiveRecords)));
          
          this.calculatedFinesDetail = this.buildCalculatedFines(this.finesDetail);
        }
      },
      (error: any) => {
        console.error('Error fetching fines detail', error);
      }
    );
    }
  }

  subscribeToEmitter(componentRef: any) {
    // if (!(componentRef instanceof  AssessmentSelectComponent)) {
    //   return;
    // }
    // const child: any = componentRef;


  }

  onListItemClick(selectedItemIdx: number) {
    this.finesList.forEach((v: any, i: any) => {
      if (i === selectedItemIdx) {
        v.isActive = true;
      } else {
        v.isActive = false;
      }
    });
    if (this.finesList[selectedItemIdx].link !== '') {
      let path = 'executor-dashboard/' + this.finesList[selectedItemIdx].link;
      this.router.navigate([path]);
    }
  }
  private safeParse(value: string | null | undefined): number {
  if (!value || value === 'null') return 0; // Handle 'null' string explicitly
  return Number(value) || 0;
  }

  // Fine fetch APIs return flat FetchXML aliases (e.g. "actionitem.mde_name"); map them into the
  // nested shape the template uses. Old nested responses pass through unchanged.
  private mapFineRecord(item: any) {
    return {
      ...item,
      mde_AssessmentEntity: {
        ...item?.mde_AssessmentEntity,
        name: item?.['account.name'] ?? item?.mde_AssessmentEntity?.name
      },
      mde_assessmentaccount: {
        mde_name: item?.['assessment.mde_name']
      },
      mde_InspectionPlan: {
        ...item?.mde_InspectionPlan,
        mde_name: item?.['actionplan.mde_name'] ?? item?.mde_InspectionPlan?.mde_name
      },
      mde_actionitem: {
        ...item?.mde_actionitem,
        mde_name: item?.['actionitem.mde_name'] ?? item?.mde_actionitem?.mde_name,
        // CRM keeps the action item name in the description fields
        mde_actionitemdescription: item?.['actionitem.mde_actionitemdescription'] ?? item?.mde_actionitem?.mde_actionitemdescription,
        mde_actionitemdescriptionarabic: item?.['actionitem.mde_actionitemdescriptionarabic'] ?? item?.mde_actionitem?.mde_actionitemdescriptionarabic,
        mde_actionitemid: item?.['actionitem.mde_actionitemid'] ?? item?.mde_actionitem?.mde_actionitemid,
        mde_clausenumberonactionitem: item?.['actionitem.mde_clausenumberonactionitem'] ?? item?.mde_actionitem?.mde_clausenumberonactionitem
      },
      mde_Violation: {
        ...item?.mde_Violation,
        mde_name: item?.['violation.mde_name'] ?? item?.mde_Violation?.mde_name,
        mde_arabicviolation: item?.['violation.mde_arabicviolation'] ?? item?.mde_Violation?.mde_arabicviolation,
        mde_clauses: item?.['violation.mde_clauses'] ?? item?.mde_Violation?.mde_clauses,
        mde_clauseinarabic: item?.['violation.mde_clauseinarabic'] ?? item?.mde_Violation?.mde_clauseinarabic,
        mde_violations: item?.['violation.mde_violations'] ?? item?.mde_Violation?.mde_violations,
        mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_Violation?.mde_clausenumber,
        mde_1stwarningfines: item?.['violation.mde_1stwarningfines'] ?? item?.mde_Violation?.mde_1stwarningfines,
        mde_2ndwarningremediationtimeframefines: item?.['violation.mde_2ndwarningremediationtimeframefines'] ?? item?.mde_Violation?.mde_2ndwarningremediationtimeframefines,
        mde_3rdwarningandsuspensionperiodfines: item?.['violation.mde_3rdwarningandsuspensionperiodfines'] ?? item?.mde_Violation?.mde_3rdwarningandsuspensionperiodfines
      }
    };
  }

  // The API returns one row per action item of the action plan. Keep only the action items whose clause
  // number matches the violation's clause number, then one card per enforcement + clause
  // (same rule as the enforcement page). Warning levels stay separate cards for the running totals.
  private groupByEnforcement(rows: any[]) {
    const grouped: any[] = [];
    const byKey = new Map<string, any>();
    const clean = (v: any) => (v === null || v === undefined) ? '' : String(v).trim();

    (rows || []).forEach((row: any) => {
      const violationClause = clean(row?.mde_Violation?.mde_clausenumber);
      const actionItemClause = clean(row?.mde_actionitem?.mde_clausenumberonactionitem);

      // action item belongs to another clause -> not part of this fine
      if (violationClause && actionItemClause && violationClause !== actionItemClause) return;

      const key = (row?.mde_enforcementid || 'single') + '|' + violationClause;
      let fine = byKey.get(key);
      if (!fine) {
        fine = { ...row, actionItems: [] };
        grouped.push(fine);
        byKey.set(key, fine);
      }
      const ai = row?.mde_actionitem;
      const alreadyAdded = fine.actionItems.some((x: any) =>
        x.mde_actionitemid ? x.mde_actionitemid === ai?.mde_actionitemid : x.mde_name === ai?.mde_name);
      if (ai && (ai.mde_name || ai.mde_actionitemid) && !alreadyAdded) {
        fine.actionItems.push(ai);
      }
    });
    return grouped;
  }

  // Running fine / waived totals across warning levels (W1, W2, W3)
  private buildCalculatedFines(fines: any[]) {
    const calculated: any[] = [];
    let cumulativeFineTotal = 0;
    let cumulativeWaivedTotal = 0;

    const sortedFines = [...(fines || [])].sort((a, b) => {
      const aNum = Number(String(a?.mde_name || '').replace('Warning', '')) || 0;
      const bNum = Number(String(b?.mde_name || '').replace('Warning', '')) || 0;
      return aNum - bNum;
    });

    sortedFines.forEach(fine => {
      cumulativeFineTotal += this.safeParse(fine.mde_totalfineammount);
      cumulativeWaivedTotal += this.safeParse(fine.mde_waivedoffamount);
      calculated.push({
        ...fine,
        cumulativeTotal: cumulativeFineTotal,
        cumulativeWaived: cumulativeWaivedTotal
      });
    });
    return calculated;
  }

  // 1 -> I, 2 -> II, ... used for the action item circles (same as the enforcement detail page)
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
}

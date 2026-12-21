import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup} from '@angular/forms';
import { Router } from '@angular/router';
import { CommonService } from 'src/app/core/services/common.service';
import { EnforcementService } from 'src/app/core/services/enforcement.service';
import { StorageService } from 'src/app/core/services/storage.service';

@Component({
  selector: 'app-enforcement-historical',
  templateUrl: './enforcement-historical.component.html',
  styleUrls: ['./enforcement-historical.component.css']
})
export class EnforcementHistoricalComponent implements OnInit {

  isArabic!: boolean;
    @Input() enforcementList: any;
    userData: any;
    form!: FormGroup;
    enforcementDetail: any[] = [];
    enforcementId?: string;  
  
     constructor( private router: Router,              
      private storageService: StorageService,
      private commonService: CommonService,
      private fb: FormBuilder,
      private enforcementService: EnforcementService
      ) { }
  
    ngOnInit(): void {
      this.isArabic = this.storageService.getSessionStorageData('isArabic');
      this.userData = this.storageService.getSessionStorageData('userDetails');
      this.form = this.fb.group({
        enforcement: [''] // default empty
      });
      const requestData = {
        assessmentUnitGuid: this.userData?.assessmentUnitValue,
      };
       this.form = this.fb.group({
        enforcement: ['']
      });
  
      this.enforcementService.fetchEnforcementHistory(requestData).subscribe(
        (res) => {
          if (res?.data) {
            const decryptedData = this.commonService.decryptUsingAES256(res?.data);
            const VOID_STATUS_CODE = 755020006;
            const PARTIALLY_PAID_STATUS_CODE = 755020005; 
            const PAID_STATUS_CODE = 755020004;
            const CLOSED_STATUS_CODE = 755020001; 
            const CANCELLED_STATUS_CODE = 755020002;

            // The array to filter the records you want to keep
            const filteredRecords = decryptedData.filter((item: any) => 
              item.mde_enforcementstatus === VOID_STATUS_CODE || 
              item.mde_enforcementstatus === PARTIALLY_PAID_STATUS_CODE || 
              item.mde_enforcementstatus === PAID_STATUS_CODE ||
              item.mde_enforcementstatus === CLOSED_STATUS_CODE ||
              item.mde_enforcementstatus === CANCELLED_STATUS_CODE
            );
            // flat FetchXML rows (one per action item) -> one row per enforcement + clause
            const mappedRecords = filteredRecords.map((item: any) => this.mapEnforcementRecord(item));
            this.enforcementDetail = JSON.parse(JSON.stringify(this.groupByEnforcement(mappedRecords)));
          }
        },
        (error: any) => {
          console.error('Error fetching enforcement detail', error);
        }
      );
    
     
    }
   
     onListItemClick(selectedItemIdx: number) {
      this.enforcementList.forEach((v: any, i: any) => {
        if (i === selectedItemIdx) {
          v.isActive = true;
        } else {
          v.isActive = false;
        }
      });
       if (this.enforcementList[selectedItemIdx].link !== '') {
        let path = 'executor-dashboard/' + this.enforcementList[selectedItemIdx].link;
        this.router.navigate([path]);
      }
    }

    goToDetail(enforcementId: string) {
      if (enforcementId) {
        this.storageService.setSessionStorageData('enforcementId', enforcementId);
        this.storageService.setSessionStorageData('isHistorical', true);
        this.router.navigate(
          ['/executor-dashboard/enforcement/detail'],
          { state: { enforcementId: enforcementId, isHistorical: true } }
        );
      } else {
        alert(this.isArabic ? 'يرجى تحديد التقييم أولاً.' : 'Please select an assessment first.');
      }
    }

    // fetchEnforcementHistory returns flat FetchXML aliases (e.g. "actionitem.mde_name").
    // Map them into the nested shape the table uses (same mapping as the enforcement detail page).
    private mapEnforcementRecord(item: any) {
      return {
        ...item,
        mde_AssessmentEntity: {
          ...item?.mde_AssessmentEntity,
          name: item?.['account.name'] ?? item?.mde_AssessmentEntity?.name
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
          mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_Violation?.mde_clausenumber
        }
      };
    }

    // Same rule as the enforcement detail page: keep only the action items whose clause number matches
    // the violation's clause number, then one row per enforcement + clause with an actionItems list.
    private groupByEnforcement(records: any[]) {
      const grouped: any[] = [];
      const byKey = new Map<string, any>();
      const clean = (v: any) => (v === null || v === undefined) ? '' : String(v).trim();

      (records || []).forEach((rec: any) => {
        const enforcementClause = clean(rec?.mde_Violation?.mde_clausenumber);
        const actionItemClause = clean(rec?.mde_actionitem?.mde_clausenumberonactionitem);

        // action item belongs to another clause -> not part of this enforcement
        if (enforcementClause && actionItemClause && enforcementClause !== actionItemClause) return;

        const key = (rec?.mde_enforcementid || 'single') + '|' + enforcementClause;
        let row = byKey.get(key);
        if (!row) {
          row = { ...rec, actionItems: [] };
          grouped.push(row);
          byKey.set(key, row);
        }
        const ai = rec?.mde_actionitem;
        const alreadyAdded = row.actionItems.some((x: any) =>
          x.mde_actionitemid ? x.mde_actionitemid === ai?.mde_actionitemid : x.mde_name === ai?.mde_name);
        if (ai && (ai.mde_name || ai.mde_actionitemid) && !alreadyAdded) {
          row.actionItems.push(ai);
        }
      });
      return grouped;
    }

  }

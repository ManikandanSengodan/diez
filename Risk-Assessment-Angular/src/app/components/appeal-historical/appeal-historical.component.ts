import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup} from '@angular/forms';
import { Router } from '@angular/router';
import { CommonService } from 'src/app/core/services/common.service';
import { AppealService } from 'src/app/core/services/appeal.service';
import { StorageService } from 'src/app/core/services/storage.service';

@Component({
  selector: 'app-appeal-historical',
  templateUrl: './appeal-historical.component.html',
  styleUrls: ['./appeal-historical.component.css']
})
export class AppealHistoricalComponent implements OnInit {

  isArabic!: boolean;
    @Input() appealList: any;
    userData: any;
    form!: FormGroup;
    appealDetail: any[] = [];
    appealId?: string;  
  
     constructor( private router: Router,              
      private storageService: StorageService,
      private commonService: CommonService,
      private fb: FormBuilder,
      private appealService: AppealService
      ) { }
  
    ngOnInit(): void {
       this.isArabic = this.storageService.getSessionStorageData('isArabic');

       this.form = this.fb.group({
        enforcement: ['']
      });
  
     
       this.userData = this.storageService.getSessionStorageData('userDetails');
      const requestData = {
        assessmentUnitGuid: this.userData?.assessmentUnitValue,
      };
  
      this.appealService.fetchAppealHistory(requestData).subscribe(
        (res) => {
          if (res?.data) {
            const decryptedData = this.commonService.decryptUsingAES256(res?.data);
            const SUBMITTED_STATUS_CODE = 755020001;
            const APPROVED_STATUS_CODE = 755020002; 
            const PARTIALLY_APPROVED_STATUS_CODE = 755020003;
            const REJECTED_STATUS_CODE = 755020004; 
            const INTERNAL_REVIEW = 755020005; 

            // The array to filter the records you want to keep
            const filteredRecords = decryptedData.filter((item: any) => 
              item.mde_appealstatus === SUBMITTED_STATUS_CODE || 
              item.mde_appealstatus === APPROVED_STATUS_CODE || 
              item.mde_appealstatus === PARTIALLY_APPROVED_STATUS_CODE ||
              item.mde_appealstatus === REJECTED_STATUS_CODE || 
              item.mde_appealstatus === INTERNAL_REVIEW
            );
            // flat FetchXML rows (one per action item) -> one row per appeal + clause
            const mappedRecords = filteredRecords.map((item: any) => this.mapAppealRecord(item));
            this.appealDetail = JSON.parse(JSON.stringify(this.groupByAppeal(mappedRecords)));
          }
        },
        (error: any) => {
          console.error('Error fetching appeal detail', error);
        }
      );
    
     
    }
  
      subscribeToEmitter(componentRef: any) {
        // if (!(componentRef instanceof  AssessmentSelectComponent)) {
        //   return;
        // }
        // const child: any = componentRef;
       
      
      }
   
     onListItemClick(selectedItemIdx: number) {
      this.appealList.forEach((v: any, i: any) => {
        if (i === selectedItemIdx) {
          v.isActive = true;
        } else {
          v.isActive = false;
        }
      });
       if (this.appealList[selectedItemIdx].link !== '') {
        let path = 'executor-dashboard/' + this.appealList[selectedItemIdx].link;
        this.router.navigate([path]);
      }
    }

    goToDetail(appealId: string) {
      if (appealId) {
        this.storageService.setSessionStorageData('appealId', appealId);
        this.storageService.setSessionStorageData('appealHistorical', true);
        this.router.navigate(
          ['/executor-dashboard/appeal/detail'],
          { state: { appealId: appealId, appealHistorical: true } }
        );
      } else {
        alert(this.isArabic ? 'يرجى تحديد التقييم أولاً.' : 'Please select an assessment first.');
      }
    }

    // fetchAppealHistory returns flat FetchXML aliases (e.g. "actionitem.mde_name").
    // Map them into the nested shape the table uses; old nested responses pass through unchanged.
    private mapAppealRecord(item: any) {
      return {
        ...item,
        mde_assessmententity: {
          ...item?.mde_assessmententity,
          name: item?.['assessmententity.name'] ?? item?.mde_assessmententity?.name
        },
        mde_inspection: {
          ...item?.mde_inspection,
          mde_name: item?.['actionplan.mde_name'] ?? item?.mde_inspection?.mde_name
        },
        mde_violation: {
          ...item?.mde_violation,
          mde_name: item?.['violation.mde_name'] ?? item?.mde_violation?.mde_name,
          mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_violation?.mde_clausenumber
        },
        mde_actionitem: {
          ...item?.mde_actionitem,
          mde_name: item?.['actionitem.mde_name'] ?? item?.mde_actionitem?.mde_name,
          // CRM keeps the action item name in the description fields
          mde_actionitemdescription: item?.['actionitem.mde_actionitemdescription'] ?? item?.mde_actionitem?.mde_actionitemdescription,
          mde_actionitemdescriptionarabic: item?.['actionitem.mde_actionitemdescriptionarabic'] ?? item?.mde_actionitem?.mde_actionitemdescriptionarabic,
          mde_actionitemid: item?.['actionitem.mde_actionitemid'] ?? item?.mde_actionitem?.mde_actionitemid,
          mde_clausenumberonactionitem: item?.['actionitem.mde_clausenumberonactionitem'] ?? item?.mde_actionitem?.mde_clausenumberonactionitem
        }
      };
    }

    // Same rule as the appeal detail page: one row per appeal + clause, listing only the action items
    // whose clause number matches the appeal's clause. Appeal clause = violation.mde_clausenumber, or the
    // clause of the action item named in the title ("Appeal for <action item>").
    // An appeal is always kept, even if none of its action items match (Action cell then shows "-").
    private groupByAppeal(rows: any[]) {
      const clean = (v: any) => (v === null || v === undefined) ? '' : String(v).trim();
      const sameText = (a: any, b: any) => clean(a).replace(/\s+/g, ' ').toLowerCase() === clean(b).replace(/\s+/g, ' ').toLowerCase();

      const appealClause = new Map<string, string>();
      (rows || []).forEach((row: any) => {
        const id = row?.mde_appealid || 'single';
        if (appealClause.get(id)) return;
        const violationClause = clean(row?.mde_violation?.mde_clausenumber);
        if (violationClause) {
          appealClause.set(id, violationClause);
          return;
        }
        const appealFor = clean(row?.mde_name).replace(/^appeal for\s*/i, '');
        if (appealFor && sameText(appealFor, row?.mde_actionitem?.mde_name)) {
          appealClause.set(id, clean(row?.mde_actionitem?.mde_clausenumberonactionitem));
        }
      });

      const grouped: any[] = [];
      const byKey = new Map<string, any>();
      (rows || []).forEach((row: any) => {
        const id = row?.mde_appealid || 'single';
        const clause = appealClause.get(id) || '';
        const key = id + '|' + clause;
        let appeal = byKey.get(key);
        if (!appeal) {
          appeal = { ...row, actionItems: [] };
          grouped.push(appeal);
          byKey.set(key, appeal);
        }

        const ai = row?.mde_actionitem;
        const actionItemClause = clean(ai?.mde_clausenumberonactionitem);
        // action item belongs to another clause -> not listed under this appeal
        if (clause && actionItemClause && clause !== actionItemClause) return;

        const alreadyAdded = appeal.actionItems.some((x: any) =>
          x.mde_actionitemid ? x.mde_actionitemid === ai?.mde_actionitemid : x.mde_name === ai?.mde_name);
        if (ai && (ai.mde_name || ai.mde_actionitemid) && !alreadyAdded) {
          appeal.actionItems.push(ai);
        }
      });
      return grouped;
    }

  }

import { Component, Input, OnInit } from '@angular/core';
import { FormBuilder, FormGroup} from '@angular/forms';
import { Router } from '@angular/router';
import { CommonService } from 'src/app/core/services/common.service';
import { FinesService } from 'src/app/core/services/fines.service';
import { StorageService } from 'src/app/core/services/storage.service';

@Component({
  selector: 'app-fines-historical',
  templateUrl: './fines-historical.component.html',
  styleUrls: ['./fines-historical.component.css']
})
export class FinesHistoricalComponent implements OnInit {

  isArabic!: boolean;
    @Input() finesList: any;
    userData: any;
    form!: FormGroup;
    finesDetail: any[] = [];
    finesId?: string;  
  
     constructor( private router: Router,              
      private storageService: StorageService,
      private commonService: CommonService,
      private fb: FormBuilder,
      private finesService: FinesService
      ) { }
  
    ngOnInit(): void {
       this.isArabic = this.storageService.getSessionStorageData('isArabic');

       this.form = this.fb.group({
        fines: ['']
      });
       this.userData = this.storageService.getSessionStorageData('userDetails');
      const requestData = {
        assessmentUnitGuid: this.userData?.assessmentUnitValue,
      };
  
      this.finesService.fetchFinesHistory(requestData).subscribe(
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
            const mappedRecords = filteredRecords.map((item: any) => this.mapFineRecord(item));
            this.finesDetail = JSON.parse(JSON.stringify(this.groupByEnforcement(mappedRecords)));
          }
        },
        (error: any) => {
          console.error('Error fetching fines detail', error);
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

    goToDetail(finesId: string) {
      if (finesId) {
        this.storageService.setSessionStorageData('finesId', finesId);
        this.storageService.setSessionStorageData('finesHistorical',true);
        this.router.navigate(
          ['/executor-dashboard/fines/detail'],
          { state: { finesId: finesId, finesHistorical: true} }
        );
      } else {
        alert(this.isArabic ? 'يرجى تحديد التقييم أولاً.' : 'Please select an assessment first.');
      }
    }

    // fetchFinesHistory returns flat FetchXML aliases (e.g. "violation.mde_name").
    // Map them into the nested shape the table uses; old nested responses pass through unchanged.
    private mapFineRecord(item: any) {
      return {
        ...item,
        mde_InspectionPlan: {
          ...item?.mde_InspectionPlan,
          mde_name: item?.['actionplan.mde_name'] ?? item?.mde_InspectionPlan?.mde_name,
          mde_AssessmentUnit: {
            ...item?.mde_InspectionPlan?.mde_AssessmentUnit,
            name: item?.['account.name'] ?? item?.mde_InspectionPlan?.mde_AssessmentUnit?.name
          }
        },
        mde_actionitem: {
          ...item?.mde_actionitem,
          mde_name: item?.['actionitem.mde_name'] ?? item?.mde_actionitem?.mde_name,
          // CRM keeps the action item name in the description fields
          mde_actionitemdescription: item?.['actionitem.mde_actionitemdescription'] ?? item?.mde_actionitem?.mde_actionitemdescription,
          mde_actionitemdescriptionarabic: item?.['actionitem.mde_actionitemdescriptionarabic'] ?? item?.mde_actionitem?.mde_actionitemdescriptionarabic,
          mde_actionitemarabicname: item?.['actionitem.mde_actionitemarabicname'] ?? item?.mde_actionitem?.mde_actionitemarabicname,
          mde_actionitemid: item?.['actionitem.mde_actionitemid'] ?? item?.mde_actionitem?.mde_actionitemid,
          mde_clausenumberonactionitem: item?.['actionitem.mde_clausenumberonactionitem'] ?? item?.mde_actionitem?.mde_clausenumberonactionitem
        },
        mde_Violation: {
          ...item?.mde_Violation,
          mde_name: item?.['violation.mde_name'] ?? item?.mde_Violation?.mde_name,
          mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_Violation?.mde_clausenumber,
          mde_1stwarningfines: item?.['violation.mde_1stwarningfines'] ?? item?.mde_Violation?.mde_1stwarningfines,
          mde_2ndwarningremediationtimeframefines: item?.['violation.mde_2ndwarningremediationtimeframefines'] ?? item?.mde_Violation?.mde_2ndwarningremediationtimeframefines,
          mde_3rdwarningandsuspensionperiodfines: item?.['violation.mde_3rdwarningandsuspensionperiodfines'] ?? item?.mde_Violation?.mde_3rdwarningandsuspensionperiodfines
        }
      };
    }

    // Same rule as the enforcement pages: keep only the action items whose clause number matches the
    // violation's clause number, then one row per enforcement + clause with an actionItems list.
    private groupByEnforcement(records: any[]) {
      const grouped: any[] = [];
      const byKey = new Map<string, any>();
      const clean = (v: any) => (v === null || v === undefined) ? '' : String(v).trim();

      (records || []).forEach((rec: any) => {
        const violationClause = clean(rec?.mde_Violation?.mde_clausenumber);
        const actionItemClause = clean(rec?.mde_actionitem?.mde_clausenumberonactionitem);

        // action item belongs to another clause -> not part of this fine
        if (violationClause && actionItemClause && violationClause !== actionItemClause) return;

        const key = (rec?.mde_enforcementid || 'single') + '|' + violationClause;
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

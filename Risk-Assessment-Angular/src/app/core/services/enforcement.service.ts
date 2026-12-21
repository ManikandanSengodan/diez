import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { StorageService } from 'src/app/core/services/storage.service';
import { CommonService } from 'src/app/core/services/common.service';
import { CommonHttpService } from './common-http.service';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class EnforcementService {
private enforcementCount = new BehaviorSubject<number | null>(null);
enforcementCount$ = this.enforcementCount.asObservable();
  constructor(
    private http: HttpClient,
    private storageService: StorageService,
    private commonService: CommonService,
    private _commonHttpService: CommonHttpService
  ) {}

  fetchEnforcementList(data: any): Observable<any> {
    // Encrypt request
    const url = this.commonService.getFullUrl('fetchEnforcementList');
    let encryptedRqstBody = {
      rqstBody: this.commonService.encryptUsingAES256(data)
    }


    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response, error) => {
        if (response) {
            this.enforcementCount.next(this.commonService.decryptUsingAES256(response.body.data).length);
          return response.body;
        } else {
          return error;
        }
      }));
  }
  // Count of Active + Draft enforcements of the user's company (header "Enforcement" tab)
  fetchHeaderEnforcementCount(data: any): Observable<any> {
    const url = this.commonService.getFullUrl('fetchEnforcementCount');
    let encryptedRqstBody = {
      rqstBody: this.commonService.encryptUsingAES256(data)
    }
    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response, error) => {
        if (response) {
          return response.body;
        } else {
          return error;
        }
      }));
  }

  // Download one saved document (annotation) of an appeal / enforcement
  downloadAppealDocument(responseguid: string, annotationId: string): Observable<any> {
    const url = this.commonService.getFullUrl("fetchDocumentList");
    const encryptedRqstBody = {
      rqstBody: this.commonService.encryptUsingAES256({ responseguid, annotationId, isDownload: true })
    };
    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response: any) => response?.body));
  }

  fetchAppealDocuments(data: any): Observable<any> {
        const url = this.commonService.getFullUrl("fetchDocumentList");
         const rqstBody = {
        responseguid:data,
        isDownload: true
      }
        let encryptedRqstBody = {
          rqstBody: this.commonService.encryptUsingAES256(rqstBody)
        }
       
        return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
          .pipe(map((response, error) => {
            if (response) {
              //console.log('file response: ', response);
              return response.body;
            } else {
              return error;
            }
          }));
      }   

  fetchEnforcementCount(){
    return this.enforcementCount;
  }

  fetchEnforcementDetail(data: any): Observable<any> {
    // Encrypt request
    const url = this.commonService.getFullUrl('fetchEnforcementDetail');
    let encryptedRqstBody = {
      rqstBody: this.commonService.encryptUsingAES256(data)
    }


    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response, error) => {
        if (response) {
          //console.log('questionnaireList response: ', response);
          return response.body;
        } else {
          return error;
        }
      }));
  }
  fetchEnforcementHistoricalDetail(data: any): Observable<any> {
    // Encrypt request
    const url = this.commonService.getFullUrl('fetchEnforcementHistoricalDetail');
    let encryptedRqstBody = {
      rqstBody: this.commonService.encryptUsingAES256(data)
    }


    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response, error) => {
        if (response) {
          //console.log('questionnaireList response: ', response);
          return response.body;
        } else {
          return error;
        }
      }));
  }

  fetchEnforcementHistory(data: any): Observable<any> {
    // Encrypt request
    const url = this.commonService.getFullUrl('fetchEnforcementHistory');
    let encryptedRqstBody = {
      rqstBody: this.commonService.encryptUsingAES256(data)
    }


    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response, error) => {
        if (response) {
          //console.log('questionnaireList response: ', response);
          return response.body;
        } else {
          return error;
        }
      }));
  }

  public saveEnforcement(data: any): Observable<any> {
    const url = this.commonService.getFullUrl('saveEnforcement');
    const encryptedRqstBody = { rqstBody: this.commonService.encryptUsingAES256(data) };
    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response: any, error: any) => {
        if (response) {
          return response.body;
        } else {
          return error;
        }
      }));
  }

  /**
   * Upload file to server. Expects payload like:
   * { subjectId, filename, responseguid, documentBody (base64), notesType }
   * usage: this.enforcementService.uploadFileToServer(attachmentRqstBody)
   */
  public uploadFileToServer(data: any): Observable<any> {
    const url = this.commonService.getFullUrl('uploadEnforcementDocuments');
      const bodyToEncrypt = {
      "appealId": data.subjectId,
      "documents": [
        {
          "fileName": data.filename,
          "base64": data.documentBody
        }
      ]
    }
    const encryptedRqstBody = { rqstBody: this.commonService.encryptUsingAES256(bodyToEncrypt) };
    
    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response: any, error: any) => {
        if (response) {
          return response.body;
        } else {
          return error;
        }
      }));
  }

  /**
   * Delete file from server. Expects payload like: { responseguid }
   * usage: this.enforcementService.deleteFileFromServer({ responseguid })
   */
  public deleteFileFromServer(data: any): Observable<any> {
    const url = this.commonService.getFullUrl('deleteEnforcement');
    const encryptedRqstBody = { rqstBody: this.commonService.encryptUsingAES256(data) };
    return this._commonHttpService.post(url, encryptedRqstBody, {}, {})
      .pipe(map((response: any, error: any) => {
        if (response) {
          return response.body;
        } else {
          return error;
        }
      }));
  }

  // fetchEnforcementDetail / fetchEnforcementHistory now return flat FetchXML aliases (e.g. "actionitem.mde_name").
  // Map them into the nested shape used by the enforcement templates.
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
        mde_actionitemid: item?.['actionitem.mde_actionitemid'] ?? item?.mde_actionitem?.mde_actionitemid
      },
      mde_Violation: {
        ...item?.mde_Violation,
        mde_name: item?.['violation.mde_name'] ?? item?.mde_Violation?.mde_name,
        mde_violationsid: item?.['violation.mde_violationsid'] ?? item?.mde_Violation?.mde_violationsid,
        mde_clausenumber: item?.['violation.mde_clausenumber'] ?? item?.mde_Violation?.mde_clausenumber,
        mde_1stwarningfines: item?.['violation.mde_1stwarningfines'] ?? item?.mde_Violation?.mde_1stwarningfines,
        mde_2ndwarningremediationtimeframefines: item?.['violation.mde_2ndwarningremediationtimeframefines'] ?? item?.mde_Violation?.mde_2ndwarningremediationtimeframefines,
        mde_3rdwarningandsuspensionperiodfines: item?.['violation.mde_3rdwarningandsuspensionperiodfines'] ?? item?.mde_Violation?.mde_3rdwarningandsuspensionperiodfines
      }
    };
  }
}

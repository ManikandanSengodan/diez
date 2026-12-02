import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LoginService } from '../core/services/login.service';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { StorageService } from '../core/services/storage.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BsModalRef } from 'ngx-bootstrap/modal/bs-modal-ref.service';
import { LanguageModalComponent } from '../components/language-modal/language-modal.component';
import { CommonService } from '../core/services/common.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit {
  public userloginForm!: FormGroup;
  public loginErrResp: string = '';
  isSubmitted: boolean = false;
  modalRef!: BsModalRef;

  constructor(private loginService: LoginService, private route: Router, public formBuilder: FormBuilder,
    private storageService: StorageService, private modalService: BsModalService, private commonService: CommonService) { }

  ngOnInit(): void {
    this.userloginForm = this.formBuilder.group({
      userId: ['', [Validators.required]],
      password: ['', [Validators.required]]
    });
  }

  clearErrMsg(event: any) {
    this.loginErrResp = '';
    // if (event.key == '\\' || event.which == 220 || event.key == ';' || event.which == 186) {
    //   event.preventDefault();
    //   return;
    // }
  }

  getControl(controlName: string): AbstractControl {
    return this.userloginForm.controls[controlName];
  }

  goToQuestionnaire() {
    this.isSubmitted = true;
    if (this.userloginForm.valid) {
      const loginData = {
        userId: this.userloginForm.value.userId,
        password: this.userloginForm.value.password
      };
      this.loginService.verifyUser(loginData).subscribe((data: any) => {
        let decryptedData = this.commonService.decryptUsingAES256(data?.data);
        // console.log('verify User data: ',decryptedData);
        if (decryptedData?.isAuth === true) {
          this.isSubmitted = false;
          this.storageService.setSessionStorageData('isAuth', true);
          this.storageService.setSessionStorageData('userDetails', decryptedData);
          let isChecker = decryptedData.role == 'Checker' ? true : false
          this.storageService.setSessionStorageData('isChecker', isChecker);
          let executorMakerCheckerEnabled = decryptedData.executorMakerCheckerEnabled;
          this.storageService.setSessionStorageData('isMakerCheckerEnabled', executorMakerCheckerEnabled);
          this.loginService.startPortalInActiveTimer();
          this.loginService.startServerStatusCheck();
          this.openLanguageModal();
        } else if (data?.error) {
          this.loginErrResp = data?.error.errMsg;
        }
      });
    } else {

    }
  }
  openLanguageModal() {
    let config = {
      class: "lang-modal"
    }
    this.modalRef = this.modalService.show(LanguageModalComponent, config);
  }

  goToForgetPassword() {
    this.route.navigate(['forget-password']);
  }

}

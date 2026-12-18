import { Component, Input,OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { LoginService } from '../core/services/login.service';
import { AbstractControl, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { StorageService } from '../core/services/storage.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BsModalRef } from 'ngx-bootstrap/modal/bs-modal-ref.service';
import { LanguageModalComponent } from '../components/language-modal/language-modal.component';
import { CommonService } from '../core/services/common.service';
import { HttpClient } from '@angular/common/http';
import { AssessmentModalComponent, AssessmentAccount } from '../components/assessment-modal/assessment-modal.component';
import { firstValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit {
  @Input() contactguid: any;
  @Input() otpDetailsData: any;
  public userloginForm!: FormGroup;
  public userloginOtpForm!: FormGroup;
  public verifyOtpForm! : FormGroup;
  public loginErrResp: string = '';
  public loginErrMsg: string = '';

  trackByIndex(index: number): number {
    return index;
  }

  /** Splits the error message so any e-mail address in it can be shown in bold. */
  get loginErrMsgParts(): { text: string; isEmail: boolean }[] {
    return (this.loginErrMsg || '')
      .split(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/)
      .filter(part => part !== '')
      .map(part => ({ text: part, isEmail: part.includes('@') }));
  }
  isSubmitted: boolean = false;
  modalRef!: BsModalRef;
  uaePassUrl: string = '';
  isLoginFailed: boolean = false;
  isConfirmed: boolean = false;
  accounts: any = []
  errorMessage: string | null = null;

  otpForm: any;
  showOtpNotification = false;
  wrongOtp = false;
  ifSetPswrd: any;
  contactEmailId: any;
  timerOn: any;
  mnt: any;
  sec: any;
  showResendOtp: any;
  ifResend: boolean = false;
  ifReachAttempt: any;
  countAttempt: any = 0;
  countAttemptResend: any = 0;
  remainingTime: any;
  endTimeOtp: any;
  startTimeOtp: any;
  expiredOtp: any;
  otpDetails: any = {};
  otp: any;
  ivValue: any;
  otpGenerated = false;
  otpSendToUser = false;
  // true when the UAE Pass login failed after the user signed in at UAE Pass
  isUaePassFailed = false;
  constructor(
    private router: Router,
    private loginService: LoginService,
    private route: Router,
    private activatedRoute: ActivatedRoute,
    public formBuilder: FormBuilder,
    private storageService: StorageService,
    private modalService: BsModalService,
    private commonService: CommonService,
    private http: HttpClient
  ) { }
  showErrorPopup(): void {
    alert(this.errorMessage); // Trigger your popup modal here
  }
  ngOnInitOld(): void {
    sessionStorage.clear();
    this.loginService.loadConfig().subscribe({
      next: (data) => {
        const key = data?.data?.key;
 //console.log("loaded")
        if (key) localStorage.setItem('sec_key', key);
      },
      error: (err) => {
        console.error('Failed to fetch config:', err);
        this.loginErrMsg = "Something went wrong during the login, please try again later!";
      }
    });
    //  const rawUrl = window.location.href;

    // const urlObj = new URL(rawUrl);

    // const errorType = urlObj.searchParams.get('error');
    const hash = window.location.hash;  // "#/login?error=sso_failed"

    // Remove the '#' character
    const hashWithoutHash = hash.substring(1);  // "/login?error=sso_failed"

    // Split at '?'
    const [path, queryString] = hashWithoutHash.split('?');

    let errorType = null;

    if (queryString) {
      // Use URLSearchParams on the queryString part only
      const params = new URLSearchParams(queryString);
      errorType = params.get('error');
    }
    // console.log("error type ", errorType)
    if (errorType === 'sso_failed' || errorType === 'userid_not_found' || errorType === 'login_failed') {
      this.loginService.showSsoErrorPopup("The portal access is restricted for the business user. However please reach out to below team for further review.")
    }
    this.userloginForm = this.formBuilder.group({
      userId: ['', [Validators.required]],
      password: ['', [Validators.required]]
    });
    this.userloginOtpForm = this.formBuilder.group({
      userId: ['', [Validators.required]],
    });

     this.verifyOtpForm = this.formBuilder.group({
      enterOtp: ['', [Validators.required]],
    });

    // 🔍 Check for SSO login query param
    this.activatedRoute.queryParams.subscribe(params => {
      // console.log("params ", params)
      if (params['sso'] === 'true') {
        this.handleSsoLogin();
      }
      if (params['error']) {
 //console.log("error uaepass", params['error'])
        if (params['error'] == 'cancelledOnApp') {
          this.loginErrMsg = "User cancelled the login.";
          this.isLoginFailed = true
        }
      } else {
        this.loginErrMsg = "Something went wrong during the login, please try again later!";
      }
      // console.log(this.loginErrMsg)

      if (params['code'] && params['state']) {
        this.handleUaepassCallback(params['code'], params['state']);
      }

    });

    const uaepassEndPoint = 'https://stg-id.uaepass.ae/'
    const redirectUri = encodeURIComponent(window.location.origin); // or environment variable
    // console.log(redirectUri)
    //const clientId = 'diez_compliance_web_stage';
    const clientId = 'diez_compliance_web_stage';
    const responseType = 'code';
    const state = 'pd3PgezRwk596u2yfRwqOgru';
    const scope = encodeURIComponent(
      'urn:uae:digitalid:profile:general urn:uae:digitalid:profile:general:profileType urn:uae:digitalid:profile:general:unifiedId'
    );
    const acrValues = encodeURIComponent('urn:safelayer:tws:policies:authentication:level:low');

    this.uaePassUrl = `${uaepassEndPoint}idshub/authorize?redirect_uri=${redirectUri}&client_id=${clientId}&response_type=${responseType}&state=${state}&scope=${scope}&acr_values=${acrValues}`;
  }
ngOnInit(): void {
  const preBootQuery = sessionStorage.getItem('pre_boot_query_params');
  const savedState = sessionStorage.getItem('uaepass_state');

  sessionStorage.removeItem('pre_boot_query_params');
  sessionStorage.removeItem('uaepass_state');
  sessionStorage.clear(); 

  // remove the used ?code=...&state=... from the address bar (the values are already saved in preBootQuery)
  if (preBootQuery && window.location.search) {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }

  this.loginService.loadConfig().subscribe({
    next: (data) => {
      const key = data?.data?.key;
      if (key) localStorage.setItem('sec_key', key);
    },
    error: (err) => {
      console.error('Failed to fetch config:', err);
      this.loginErrMsg = "Something went wrong during the login, please try again later!";
    }
  });

  this.userloginForm = this.formBuilder.group({
    userId: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  this.userloginOtpForm = this.formBuilder.group({
    userId: ['', [Validators.required]],
  });

  this.verifyOtpForm = this.formBuilder.group({
      enterOtp: ['', [Validators.required]],
    });

  if (preBootQuery) {
    const params = new URLSearchParams(preBootQuery);
    const uaeError = params.get('error');
    const uaeErrorDescription = params.get('error_description');
    const uaeCode = params.get('code');
    const uaeState = params.get('state');

    if (uaeError) {
      console.log('UAE Pass error:', uaeError, uaeErrorDescription);
      this.loginErrMsg = "User cancelled the login." //uaeErrorDescription || 'UAE Pass login failed or was cancelled.';
      this.isLoginFailed = true;
    } else if (uaeCode && uaeState) {
      if (uaeState !== savedState) {
        console.error('State mismatch — possible CSRF or stale session');
        this.loginErrMsg = 'Security validation failed. Please try logging in again.';
        this.isLoginFailed = true;
      } else {
        this.handleUaepassCallback(uaeCode, uaeState);
      }
    }
  }

  this.activatedRoute.queryParams.subscribe(params => {
    if (params['sso'] === 'true') {
      this.handleSsoLogin();
    }

    if (params['error']) {
      const errorType = params['error'];
      if (['sso_failed', 'userid_not_found', 'login_failed'].includes(errorType)) {
        this.loginService.showSsoErrorPopup(
          "The portal access is restricted for the business user. However please reach out to below team for further review."
        );
      } else {
        this.loginErrMsg = 'Something went wrong during the login, please try again later!';
        this.isLoginFailed = true;
      }
    }
  });
}

  redirectToUaePass() {
  const state = crypto.randomUUID();
  sessionStorage.setItem('uaepass_state', state);

  const uaepassEndPoint = 'https://stg-id.uaepass.ae/';
  const redirectUri = encodeURIComponent(window.location.origin);
  const clientId = 'diez_compliance_web_stage';
  const responseType = 'code';
  const scope = encodeURIComponent(
    'urn:uae:digitalid:profile:general urn:uae:digitalid:profile:general:profileType urn:uae:digitalid:profile:general:unifiedId'
  );
  const acrValues = encodeURIComponent('urn:safelayer:tws:policies:authentication:level:low');

  const uaePassUrl = `${uaepassEndPoint}idshub/authorize?redirect_uri=${redirectUri}&client_id=${clientId}&response_type=${responseType}&state=${state}&scope=${scope}&acr_values=${acrValues}`;

  window.location.href = uaePassUrl;
}

  clearErrMsg(event: any) {
    this.loginErrResp = '';
  }

  closePopup() {
    this.loginErrMsg = '';
    this.isLoginFailed = false;
    if (this.isUaePassFailed) {
      this.isUaePassFailed = false;
      this.loginService.endUaePassSession();
    }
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
        if (data?.token) {
          localStorage.setItem('auth_token', data.token);
        }
        // console.log("res")
        let decryptedData = this.commonService.decryptUsingAES256(data?.data);
        if (decryptedData?.isAuth === true) {
          this.isSubmitted = false;
          this.loginService.setSession(decryptedData);
          this.loginService.openLanguageModal();
        } else if (data?.error) {
          this.loginErrResp = data?.error.errMsg;
        }
      });
    }
  }

   sendOtp() {
    this.isSubmitted = true;
    if (this.userloginOtpForm.valid) {
      const loginData = {
        userId: this.userloginOtpForm.value.userId,
      };

    let OTP = '';
    let digits = '1234567890'
    for (let i = 0; i < 6; i++) {
      OTP += digits[Math.floor(Math.random() * 10)];
    }
    this.otp = OTP;
    this.expiredOtp = false;
    const d = new Date();
    this.startTimeOtp = d.getTime();
    this.endTimeOtp = this.startTimeOtp + (15 * 60000);
    this.remainingTime = this.endTimeOtp - this.startTimeOtp;
    this.timerOn = true;
    this.startTimer(this.remainingTime);
    let rqstBody: any;
    this.contactguid = loginData.userId;
    rqstBody = {
      contactguid: this.contactguid,
      generatedOtp: this.otp,
      ifSetPswrd: this.ifSetPswrd,
      auth: this.ivValue,
      countAttempt: 0,
      countAttemptResend: 0,
      otpSentTime: this.startTimeOtp
    };
      //let res = this.sendEmailWithOtp(rqstBody, false);
     this.sendEmailWithOtp(rqstBody, false).subscribe({
          next: (result) => {
          this.isSubmitted = false;

          if (result.isEmailSent) {
          // ===== SUCCESS =====
          this.loginErrResp = "OTP sent to the Email successfully";
          this.showOtpNotification = true;
          this.otpGenerated = true;
          this.otpSendToUser = true;
          this.wrongOtp = false;
          this.ifResend = false;
          this.ifReachAttempt = false;
          } else {
          // ===== ERROR FROM BACKEND =====
          this.loginErrResp = result.errorMsg || "Failed to send OTP. Please try again.";

          // Optional: reset some flags
          this.otpGenerated = false;
          this.otpSendToUser = false;
          }
          },
          error: (err) => {
          // Network / HTTP error
          this.isSubmitted = false;
          this.loginErrResp = "Something went wrong while sending OTP";
          console.error(err);
          }
          });

      }
  }

  verifyOtp() {
    this.isSubmitted = true;

    if (this.verifyOtpForm.valid) {

      let otpEntered = this.verifyOtpForm.value.enterOtp;

      let rqstBody: any;
      rqstBody = {
        contactguid: this.contactguid,
        ifSetPswrd: this.ifSetPswrd,
        auth: this.ivValue,
        generatedOtp: this.otp,
        countAttempt: (this.otpDetails.wrongotpcount + 1),
        countAttemptResend: this.otpDetails.resendotpcount
      };
      //if (otpEntered == this.otp) {
        rqstBody['countAttempt'] = 0;
        const loginData = {
        userId: this.userloginOtpForm.value.userId,
        isOtp :true,
        otp:otpEntered,
      };
        this.loginService.verifyUser(loginData).subscribe((data: any) => {
        if (data?.token) {
          localStorage.setItem('auth_token', data.token);
        }
        // console.log("res")
        let decryptedData = this.commonService.decryptUsingAES256(data?.data);
        if (decryptedData?.isAuth === true) {
          this.isSubmitted = false;
          this.loginService.setSession(decryptedData);
          this.loginService.fetchUserAssAccounts()
          //this.loginService.openLanguageModal();
        } else if (data?.error) {
          this.loginErrResp = data?.error.errMsg;
        }
        });

      //} 
      // else {
      //   this.loginErrResp = "inValid OTP...!";
      // }
    }

  }

  resendOtp() {
    this.verifyOtpForm.reset();
    if ((this.otpDetails.resendotpcount + 1) > 3) {
      let rqstBody: any;
      rqstBody = {
        contactguid: this.contactguid,
        ifSetPswrd: this.ifSetPswrd,
        auth: this.ivValue,
        generatedOtp: this.otp,
        countAttempt: this.otpDetails.wrongotpcount,
        countAttemptResend: this.otpDetails.resendotpcount
      };
      this.loginService.updateWrongOtpCount(rqstBody).subscribe((data: any) => {
        //console.log('otp count sent: ',data);
        let decryptedData = this.commonService.decryptUsingAES256(data?.data);
        if (decryptedData?.success == true) {
          this.ifReachAttempt = true;
          this.otpGenerated = false;
          this.otpSendToUser = false;
          this.timerOn = false;
        }
      });
    } else {
      let rqstBody: any;

      let OTP = '';
    let digits = '1234567890'
    for (let i = 0; i < 6; i++) {
      OTP += digits[Math.floor(Math.random() * 10)];
    }
    this.otp = OTP;
    // Reset timer values
    const d = new Date();
    this.startTimeOtp = d.getTime();
    this.endTimeOtp = this.startTimeOtp + (15 * 60000); // 1 minute
    this.remainingTime = this.endTimeOtp - this.startTimeOtp;
      rqstBody = {
          contactguid: this.contactguid,
          generatedOtp: this.otp,
          ifSetPswrd: this.ifSetPswrd,
          auth: this.ivValue,
          countAttempt: 0,
          countAttemptResend: 0,
          otpSentTime: this.startTimeOtp
      };
      //console.log('resend rqstbody: ',rqstBody)
      //this.sendEmailWithOtp(rqstBody, true);
        this.sendEmailWithOtp(rqstBody, false).subscribe({
        next: (result) => {
            this.isSubmitted = false;

            if (result.isEmailSent) {
            // ===== SUCCESS =====
            this.loginErrResp = "OTP sent to the Email successfully";
            this.showOtpNotification = true;
            this.otpGenerated = true;
            this.otpSendToUser = true;
            this.wrongOtp = false;
            this.ifResend = false;
            this.ifReachAttempt = false;

            this.expiredOtp = false;
            this.timerOn = true;
            this.startTimer(this.remainingTime);
            } else {
            // ===== ERROR FROM BACKEND =====
            this.loginErrResp = result.errorMsg || "Failed to send OTP. Please try again.";

            // Optional: reset some flags
            this.otpGenerated = false;
            this.otpSendToUser = false;
            }
            },
            error: (err) => {
            // Network / HTTP error
            this.isSubmitted = false;
            this.loginErrResp = "Something went wrong while sending OTP";
            console.error(err);
            }
        });
    }

  }

  // sendEmailWithOtp(rqstBody: any, isResend: boolean) {
  //   let isEmailSent;
  //   this.loginService.sendEmailWithOtp(rqstBody).subscribe((data: any) => {
  //     //console.log('email sent: ',data);
  //     let decryptedData = this.commonService.decryptUsingAES256(data?.data);
  //     if (decryptedData?.isEmailSent == true) {
  //       this.showOtpNotification = true;
  //       this.otpGenerated = true;
  //       this.otpSendToUser = true;
  //       if (isResend) {
  //         this.ifResend = true;
  //         this.wrongOtp = false;
  //       } else {
  //         this.wrongOtp = false;
  //         this.ifResend = false;
  //         this.ifReachAttempt = false;
  //       }
        
  //     }
  //      isEmailSent = decryptedData?.isEmailSent;
  //   });
  //   return isEmailSent;
  // }

 sendEmailWithOtp(rqstBody: any, isResend: boolean = false) {
  return this.loginService.sendEmailWithOtp(rqstBody).pipe(
    map((response: any) => {
      // response is usually the full body
      const body = response?.body || response;

      // Decrypt data if present
      let decryptedData: any = null;
      if (body?.data) {
        decryptedData = this.commonService.decryptUsingAES256(body.data);
      }

      const isEmailSent = decryptedData?.isEmailSent === true;
      const errorMsg = body?.error?.errMsg || body?.error || null;

      return {
        isEmailSent,
        errorMsg,
        raw: body
      };
    })
  );
}

    startTimer(remaining: any) {
    let m: any = Math.floor(remaining / 60000);
    let s: any = ((remaining % 60000) / 1000).toFixed(0);

    this.mnt = m < 10 ? '0' + m : m;
    this.sec = s < 10 ? '0' + s : s;

    remaining -= 1000;

    if (remaining >= 0 && this.timerOn) {
      setTimeout(() => {
        this.startTimer(remaining);
      }, 1000);
      return;
    } else {
      this.timerOn = false;
      if (remaining <= 0) {
        this.expiredOtp = true;
      }
      /* end of time */
    }

    if (!this.timerOn) {
      this.otpGenerated = false;
      if (!this.ifReachAttempt) {
        this.showOtpNotification = false;
      }
      return;
    }
  }

  handleSsoLogin() {
    this.activatedRoute.queryParams.subscribe(params => {
      const nonce = params['nonce'];
      if (!nonce) {
        this.loginErrResp = 'Missing nonce for SSO validation.';
        return;
      }

      this.http.post(`/api/sso/result`, { nonce }).subscribe({
        next: (res: any) => {
          if (res?.body?.token) {
            localStorage.setItem('auth_token', res.body.token);
          }
          const encryptedData = res?.body?.data;
          if (!encryptedData) {
            this.loginErrMsg = 'Encrypted data missing';
            this.isLoginFailed = true;
            return;
          }

          const decryptedRes = this.commonService.decryptUsingAES256(encryptedData);
          // console.log(decryptedRes, "decryptedRes")
          if (decryptedRes?.isAuth === true) {
            this.loginService.setSession(decryptedRes);
            this.loginService.openLanguageModal();
          } else {
            // console.log("error log 1")
            //this.loginErrResp = 'SSO login failed.';
            this.loginErrMsg = "Currently, the portal access is restricted for the business user. However please reach out to below team for further review.";
            this.isLoginFailed = true;
          }
        },
        error: () => {
          // console.log("error log 2")

          this.loginErrMsg = "Currently, the portal access is restricted for the business user. However please reach out to below team for further review.";
          this.isLoginFailed = true;
          this.loginErrResp = 'SSO session expired, invalid, or nonce mismatch.';
        }
      });
    });
  }
  // handleUaepassCallback(code: string, state: string) {
  //   this.http.post(`/api/uaepass`, { code, state }).subscribe({
  //     next: (res: any) => {
  //       if (res?.token) {
  //         localStorage.setItem('auth_token', res.token);
  //       }
  //       const decryptedRes = this.commonService.decryptUsingAES256(res?.body?.data);
  //       if (decryptedRes?.isAuth === true) {
  //         this.setSession(decryptedRes);
  //         this.storageService.setSessionStorageData('isUAEPass', true);
  //         this.openLanguageModal();
  //       } else {
  //         this.loginErrMsg = "Currently, the portal access is restricted for the UAE PASS user. However please reach out to below team for further review.";
  //         this.isLoginFailed = true;
  //         //this.loginErrResp = 'UAE Pass login failed.';
  //       }
  //     },
  //     error: () => {
  //       this.loginErrMsg = "Currently, the portal access is restricted for the UAE PASS user. However please reach out to below team for further review.";
  //       this.isLoginFailed = true;
  //       this.loginErrResp = 'Error during UAE PASS login.';
  //     }
  //   });
  // }

  handleUaepassCallback(code: string, state: string) {
    // console.log('handleUaepassCallback invoked with:', { code, state });

    this.http.post(`/api/uaepass`, { code, state }).subscribe({
      next: (res: any) => {
        // console.log('Response from /api/uaepass:', res);
        if (!res?.body?.data) {
          console.warn('No encrypted data found in response body');
          this.loginErrMsg = "Login response missing required data.";
          this.isLoginFailed = true;
          return;
        }
        try {
          const decryptedRes = this.commonService.decryptUsingAES256(res?.body?.data);
          // console.log('Decrypted response data:', decryptedRes);

          if (decryptedRes?.isAuth === true) {
     //console.log('User is authenticated, setting session');
            if (decryptedRes.token) {
              // console.log('Storing token from decrypted response');
              localStorage.setItem('auth_token', decryptedRes.token);
            }
            this.loginService.setSession(decryptedRes);
            this.storageService.setSessionStorageData('isUAEPass', true);

            this.loginService.fetchUserAssAccounts()
          } else if (decryptedRes?.errorType === 'BIG_ERROR') {
            // UAE ID matches another user's email: show the dashboard error page
            this.route.navigate(['uae-id-mismatch']);
          } else if (decryptedRes?.errorType === 'SMALL_ERROR') {
            // email / UAE ID mismatch: error popup on the login page
            this.loginErrMsg = "This Service is only for registered users, please contact DIEZ support at diez_inspection@diez.ae in order to access the services";
            this.isLoginFailed = true;
            this.isUaePassFailed = true;
          } else {
            this.isUaePassFailed = true;
            if (res?.body?.error && res?.body?.error?.errMsg == "User not present") {
              // this.loginErrMsg = "Currently, the portal access is restricted for the UAE PASS user. However please reach out to below team for further review.";
              this.loginErrMsg = "This Service is only for registered users, please contact DIEZ support at diez_inspection@diez.ae in order to access the services";
            } else {
              this.loginErrMsg = "This Service is only for registered users, please contact DIEZ support at diez_inspection@diez.ae in order to access the services";
            }
            // console.warn('Authentication failed or isAuth flag not true:', decryptedRes);
            this.isLoginFailed = true;
            // Optionally, log the decrypted response for further insight
            // this.loginErrResp = 'UAE Pass login failed.';
          }
        } catch (error) {
          console.error('Error decrypting the response data:', error);
          this.loginErrMsg = "Failed to process the login response. Please try again later.";
          this.isLoginFailed = true;
        }
      },
      error: (err) => {
        console.error('Error during /api/uaepass HTTP call:', err);
        this.loginErrMsg = "The portal access is restricted for the UAE PASS user. However please reach out to below team for further review.";
        this.isLoginFailed = true;
        this.loginErrResp = 'Error during UAE PASS login.';
      }
    });
  }

  goToForgetPassword() {
    this.route.navigate(['forget-password']);
  }
}

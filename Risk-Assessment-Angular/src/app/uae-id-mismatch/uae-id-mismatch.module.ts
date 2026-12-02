import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { UaeIdMismatchComponent } from './uae-id-mismatch.component';

const routes: Routes = [{ path: '', component: UaeIdMismatchComponent }];

@NgModule({
  declarations: [UaeIdMismatchComponent],
  imports: [CommonModule, SharedModule, RouterModule.forChild(routes)],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class UaeIdMismatchModule { }

import React from 'react';
import { fn } from 'storybook/test';
import { Title, Primary, Stories } from '@storybook/addon-docs/blocks';
import i18n from '../src/i18n';
import SpecTable from './SpecTable';
import { SPEC } from './spec';
import SchoolDashboard from '../src/school/SchoolDashboard';
import SignOutCard from '../src/auth/SignOutCard';
const docs = { page: () => <><Title /><SpecTable spec={SPEC.school} /><Primary /><Stories includePrimary={false} /></> };
export default { title: 'School/1 Class list', component: SchoolDashboard, tags: ['autodocs'], parameters: { docs } };

const render = (args, { globals }) => <SchoolDashboard {...args} lang={globals.lang} t={i18n[globals.lang]}
  signOut={<SignOutCard lang={globals.lang} email="adult@example.com" childName="Amina" isSchool onSignOut={fn()} />} />;
const args = { schools: [{ school_id: 's1', name: 'Government School Bamenda', role: 'director' }], onBack: fn(),
  classes: [{ class_id: 'c1', class_name: 'Class 5', academic_year: '2026/27', student_count: 2 }] };
export const Director = { render, args };
export const NoClassYet = { render, args: { ...args, schools: [{ ...args.schools[0], role: 'teacher' }], classes: [] } };

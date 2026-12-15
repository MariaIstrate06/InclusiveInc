import { Routes } from '@angular/router';
import { About } from './pages/about';
import { Community } from './pages/community';
import { DocumentPage } from './pages/document';
import { Home } from './pages/home';
import { Library } from './pages/library';
import { LivePage } from './pages/live';
import { MediaPage } from './pages/media';

export const routes: Routes = [
  { path: '', component: Home, title: 'InclusiveInc' },
  { path: 'documente', component: Library, data: { kind: 'docs' }, title: 'Documente · InclusiveInc' },
  { path: 'documente/:id', component: DocumentPage, title: 'Document · InclusiveInc' },
  { path: 'transcrieri', component: Library, data: { kind: 'transcripts' }, title: 'Transcrieri · InclusiveInc' },
  { path: 'transcrieri/live', component: LivePage, title: 'Transcriere live · InclusiveInc' },
  { path: 'transcrieri/:id', component: MediaPage, title: 'Transcriere · InclusiveInc' },
  { path: 'comunitate', component: Community, title: 'Comunitate · InclusiveInc' },
  { path: 'despre', component: About, title: 'Despre · InclusiveInc' },
  { path: '**', redirectTo: '' },
];

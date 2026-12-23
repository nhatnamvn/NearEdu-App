import type { EntityId } from "../common";

export interface SubjectCategory {
  readonly id: EntityId;
  name: string;
}

export interface EducationLevel {
  readonly id: EntityId;
  name: string;
}

export interface Subject {
  readonly id: EntityId;
  name: string;
  level?: EducationLevel;
  category?: SubjectCategory;
}

export interface TutorSubject {
  tutorId: EntityId;
  subjectId: Subject["id"];
}

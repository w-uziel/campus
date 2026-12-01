import type { Assignment, Course } from "./types";
import type { GradebookEntry, GradebookSnapshot, GradeObservation } from "./grades/types";
import { DEMO_SCALE } from "./grades/gpa";
import { calculateCourseGrade } from "./grades/engine";
const entry = (id: string, title: string, earned: number | null, possible: number, categoryId="coursework", periodId="p2"): GradebookEntry => ({ id,title,earned,possible,categoryId,periodId,exception:"none",itemWeight:1 });
export function freezeSource<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) { Object.values(value).forEach(freezeSource); Object.freeze(value); } return value;
}
export function createDemoGradebooks(courses: readonly Course[], assignments: readonly Assignment[]): readonly GradebookSnapshot[] {
  return freezeSource(courses.map(course => {
    const weighted=course.id === "ap-biology" || course.id === "english-11";
    const entries = assignments.filter(a => a.courseId===course.id).map(a => entry(a.id,a.title,a.score??null,a.points??100,a.type==="quiz"&&weighted?"assessment":"coursework"));
    if (course.id==="ap-biology") entries.push(entry("bio-labs","Microscopy Lab",65,70),entry("bio-test","Cell Structure Test",94,100,"assessment"),entry("bio-dropped","Introductory Quiz",70,100,"assessment"),{...entry("bio-extra","Lab extension credit",2,0),exception:"excused"});
    if (course.id==="us-history") entries.push(entry("his-essay","Foundations Essay",88,100),entry("his-quiz","Colonial America Quiz",44,50));
    if (course.id==="precalculus") entries.push(entry("math-set","Functions Problem Set",73,80));
    if (course.id==="english-11") entries.push(entry("ela-analysis","Poetry Analysis",92,100),entry("ela-practice","Literary Terms Quiz",93,100,"assessment"));
    entries.push(entry(`${course.id}-p1-work`,"September Portfolio",course.grade,100,"coursework","p1"));
    if (weighted) entries.push(entry(`${course.id}-p1-test`,"September Assessment",course.grade,100,"assessment","p1"));
    // AP assessments drop one per period; include an independently recorded low score.
    if (course.id==="ap-biology") entries.push(entry("bio-p1-drop","September Practice Quiz",65,100,"assessment","p1"));
    const book: GradebookSnapshot = {
      courseId:course.id,snapshotId:`demo-${course.id}-2026-10-15-v1`,complete:true,recordedGrade:course.grade,precision:0,
      method:weighted?"weighted":"points",categories:[{id:"coursework",title:weighted?"Coursework":"All coursework",weight:weighted?40:100,method:course.id==="english-11"?"percentage":"points",dropLowest:0,dropRank:"percentage",dropTie:"source-order",zeroPointExtraCredit:course.id!=="english-11"},...(weighted?[{id:"assessment",title:"Assessments",weight:60,method:"points" as const,dropLowest:course.id==="ap-biology"?1:0,dropRank:"percentage" as const,dropTie:"source-order" as const,zeroPointExtraCredit:false}]:[])],
      periods:[{id:"p1",title:"September",weight:40},{id:"p2",title:"October",weight:60}],entries,
      finals:[{id:`${course.id}-final`,title:"Term final",weight:20,possible:100,earned:null}],scale:DEMO_SCALE,
      scores:{min:0,increment:.01,maxPercent:110,zeroPointMax:10},
      rules:{missing:"zero",emptyCategory:"distribute-evenly",emptyPeriod:"omit",roundCategory:null,roundPeriod:null,roundCourse:null},
      credits:course.id==="us-history"?.5:1,level:course.id==="ap-biology"?"ap":course.id==="precalculus"?"honors":"regular",gpaPolicy:"include",
    };
    const calculated=calculateCourseGrade(book);
    if (calculated.value===null || Math.abs(calculated.value-(course.grade??0))>1e-8) throw new Error(`Incoherent demo baseline ${course.id}: ${calculated.value} ${calculated.diagnostics.join(" ")}`);
    return book;
  }));
}
/** Each historical observation is computed from a separately seeded full snapshot. */
export function createDemoHistory(books: readonly GradebookSnapshot[]): readonly GradeObservation[] {
  return freezeSource(books.flatMap(book => ["2026-09-18T16:00:00Z","2026-10-02T16:00:00Z","2026-10-15T16:00:00Z"].flatMap((timestamp,i) => {
    const snapshot={...book,entries:book.entries.map(e => ({...e,earned:e.earned===null?null:Math.max(0,Number((e.earned-(2-i)*e.possible*.01).toFixed(2)))}))};
    const c=calculateCourseGrade(snapshot);
    return [null,...book.periods.map(p=>p.id)].map(periodId => ({id:`${book.courseId}-${periodId??"overall"}-${i}`,courseId:book.courseId,periodId,timestamp,value:periodId?c.periods[periodId].value:c.value,provenance:"demo" as const}));
  })));
}

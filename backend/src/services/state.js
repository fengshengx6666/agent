/**
 * 进程内存数据（演示用）。
 * 生产环境替换为数据库（如 SQLite/Postgres）。
 */
import { courses as seedCourses } from '../data/seeds.js'
import { knowledgeBases as seedKb } from '../data/seeds.js'
import { reviewItems as seedReview } from '../data/seeds.js'

export const state = {
  courses: [...seedCourses],
  courseFlags: {}, // courseId -> 'published' | 'offline' | 'normal'
  knowledgeBases: [...seedKb],
  reviewItems: [...seedReview],
  kbSeq: 100,
  reviewSeq: 100
}

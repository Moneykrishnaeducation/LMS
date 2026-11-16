import React from 'react';
import { Link } from 'react-router-dom';
import { Star, Clock, Users, BookOpen, ArrowRight } from 'lucide-react';
import { Course } from '../../types';

interface CourseCardProps {
  course: Course;
  isEnrolled?: boolean;
  progress?: number;
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, isEnrolled, progress }) => {
  if (!course || typeof course !== 'object') {
    return null;
  }

  const levelColors: Record<string, string> = {
    beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    intermediate: 'bg-teal-50 text-teal-700 border-teal-200',
    advanced: 'bg-purple-50 text-purple-700 border-purple-200',
    all_levels: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const rawLevel = course.course_level || 'all_levels';
  const levelStr = String(rawLevel).toLowerCase();
  const levelDisplay = levelStr.replace(/_/g, ' ');

  const duration = Number(course.duration_minutes) || 0;
  const hours = Math.max(1, Math.round(duration / 60));

  const ratingNum = Number(course.rating) || 0;
  const reviewsCount = Number(course.reviews_count) || 0;
  const studentsCount = Number(course.students_count) || 0;

  const thumbnail = course.thumbnail || '/placeholder-course.svg';
  const instructorName = course.instructor_name || 'Instructor';

  const categoryName = typeof course.category === 'object' && course.category !== null
    ? (course.category as any).name
    : (typeof course.category === 'string' ? course.category : (course as any).category_name || '');

  const priceNum = Number(course.price) || 0;
  const discountPriceNum = course.discount_price ? Number(course.discount_price) : null;
  const progressNum = progress !== undefined ? Math.round(Number(progress)) : undefined;

  let firstLessonId = 1;
  if (course.sections) {
    for (const sec of course.sections) {
      if (sec.lessons && sec.lessons.length > 0) {
        firstLessonId = sec.lessons[0].id;
        break;
      }
    }
  }

  return (
    <div className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full">
      {/* Thumbnail */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-900 flex items-center justify-center">
        {course.thumbnail ? (
          <img
            src={course.thumbnail}
            alt={course.title || 'Course'}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 flex flex-col items-center justify-center p-4 text-center">
            <BookOpen className="w-8 h-8 text-emerald-400 opacity-60 mb-1" />
            <span className="text-[11px] font-bold text-slate-300 line-clamp-1">{course.title}</span>
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {categoryName && (
            <span className="px-2.5 py-1 text-[11px] font-semibold bg-white/95 backdrop-blur text-slate-800 rounded-full shadow-xs">
              {categoryName}
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3">
          <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md border backdrop-blur bg-white/90 ${levelColors[levelStr] || 'bg-slate-100'}`}>
            {levelDisplay}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Instructor line */}
          <div className="flex items-center gap-2 mb-2">
            {course.instructor_avatar && (
              <img
                src={course.instructor_avatar}
                alt={instructorName}
                className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200"
              />
            )}
            <span className="text-xs text-slate-500 font-medium truncate">
              {instructorName}
            </span>
          </div>

          {/* Title */}
          <Link to={`/courses/${course.id}`}>
            <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2 group-hover:text-emerald-600 transition-colors mb-2">
              {course.title}
            </h3>
          </Link>

          {/* Short subtitle / description */}
          <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">
            {course.subtitle || course.description || ''}
          </p>
        </div>

        {/* Progress bar if enrolled */}
        {isEnrolled && progressNum !== undefined ? (
          <div className="mt-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs mb-1.5 font-medium">
              <span className="text-slate-600">Course Progress</span>
              <span className="text-emerald-600 font-bold">{progressNum}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-500"
                style={{ width: `${progressNum}%` }}
              ></div>
            </div>
            <Link
              to={`/learn/${course.id}/lesson/${firstLessonId}`}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <span>Continue Learning</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div>
            {/* Meta tags */}
            <div className="flex items-center justify-between text-xs text-slate-500 py-2 border-t border-slate-100 mb-3">
              <div className="flex items-center gap-1 text-amber-500 font-semibold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{ratingNum.toFixed(1)}</span>
                <span className="text-slate-400 font-normal">({reviewsCount})</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>{hours} hrs</span>
              </div>
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span>{studentsCount.toLocaleString()}</span>
              </div>
            </div>

            {/* Price & Action */}
            <div className="flex items-center justify-between pt-2">
              <div>
                {discountPriceNum !== null ? (
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-slate-900">
                      ${discountPriceNum.toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-400 line-through">
                      ${priceNum.toFixed(2)}
                    </span>
                  </div>
                ) : (
                  <span className="text-lg font-black text-slate-900">
                    {priceNum === 0 ? 'Free' : `$${priceNum.toFixed(2)}`}
                  </span>
                )}
              </div>

              <Link
                to={`/courses/${course.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-emerald-600 transition-colors shadow-xs"
              >
                <span>Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

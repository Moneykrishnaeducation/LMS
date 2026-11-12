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
  const levelColors: Record<string, string> = {
    beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    intermediate: 'bg-blue-50 text-blue-700 border-blue-200',
    advanced: 'bg-purple-50 text-purple-700 border-purple-200',
    all_levels: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const hours = Math.round(course.duration_minutes / 60);

  return (
    <div className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full">
      {/* Thumbnail */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
        <img
          src={course.thumbnail}
          alt={course.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {course.category && (
            <span className="px-2.5 py-1 text-[11px] font-semibold bg-white/95 backdrop-blur text-slate-800 rounded-full shadow-xs">
              {course.category.name}
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3">
          <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md border backdrop-blur bg-white/90 ${levelColors[course.course_level] || 'bg-slate-100'}`}>
            {course.course_level.replace('_', ' ')}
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
                alt={course.instructor_name}
                className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200"
              />
            )}
            <span className="text-xs text-slate-500 font-medium truncate">
              {course.instructor_name}
            </span>
          </div>

          {/* Title */}
          <Link to={`/courses/${course.id}`}>
            <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2 group-hover:text-indigo-600 transition-colors mb-2">
              {course.title}
            </h3>
          </Link>

          {/* Short subtitle / description */}
          <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">
            {course.subtitle || course.description}
          </p>
        </div>

        {/* Progress bar if enrolled */}
        {isEnrolled && progress !== undefined ? (
          <div className="mt-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs mb-1.5 font-medium">
              <span className="text-slate-600">Course Progress</span>
              <span className="text-indigo-600 font-bold">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <Link
              to={`/learn/${course.id}/lesson/${course.sections?.[0]?.lessons?.[0]?.id || 1}`}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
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
                <span>{course.rating.toFixed(1)}</span>
                <span className="text-slate-400 font-normal">({course.reviews_count})</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>{hours} hrs</span>
              </div>
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span>{course.students_count.toLocaleString()}</span>
              </div>
            </div>

            {/* Price & Action */}
            <div className="flex items-center justify-between pt-2">
              <div>
                {course.discount_price ? (
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-slate-900">
                      ${course.discount_price}
                    </span>
                    <span className="text-xs text-slate-400 line-through">
                      ${course.price}
                    </span>
                  </div>
                ) : (
                  <span className="text-lg font-black text-slate-900">
                    {course.price === 0 ? 'Free' : `$${course.price}`}
                  </span>
                )}
              </div>

              <Link
                to={`/courses/${course.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 transition-colors shadow-xs"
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

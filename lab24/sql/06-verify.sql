-- ============================================================
-- Проверка результатов лабораторной работы № 24
-- Вариант 1: «Деканат», группа 478
-- ============================================================

USE [Деканат];
GO

SET NOCOUNT ON;
GO

PRINT N'=== Проверка объектов и данных ===';

SELECT
    N'Процедура ПовыситьНагрузкуКафедры' AS [Объект],
    CASE
        WHEN OBJECT_ID(N'dbo.ПовыситьНагрузкуКафедры', N'P') IS NOT NULL
            THEN N'PASS'
        ELSE N'FAIL'
    END AS [Результат]
UNION ALL
SELECT
    N'Функция СтажПреподавателя',
    CASE
        WHEN OBJECT_ID(N'dbo.СтажПреподавателя', N'FN') IS NOT NULL
            THEN N'PASS'
        ELSE N'FAIL'
    END
UNION ALL
SELECT
    N'Триггер trg_Дисциплины_ПроверкаЧасов',
    CASE
        WHEN OBJECT_ID(N'dbo.trg_Дисциплины_ПроверкаЧасов', N'TR') IS NOT NULL
            THEN N'PASS'
        ELSE N'FAIL'
    END;

SELECT
    CASE
        WHEN EXISTS (SELECT 1 FROM dbo.[Группы] WHERE [Номер] = N'478')
            THEN N'PASS'
        ELSE N'FAIL'
    END AS [Группа 478],
    CASE
        WHEN
        (
            SELECT COUNT(*)
            FROM dbo.[Группы]
            WHERE [Номер] IN (N'101', N'102', N'103', N'104', N'105')
        ) = 5
            THEN N'PASS'
        ELSE N'FAIL'
    END AS [Группы 101-105],
    CASE
        WHEN dbo.СтажПреподавателя(DATEFROMPARTS(2000, 9, 1)) LIKE N'%лет%'
            THEN N'PASS'
        ELSE N'FAIL'
    END AS [Функция стажа];

SELECT
    SUM([Часы]) AS [ОбщееКоличествоЧасов],
    N'478' AS [Группа]
FROM dbo.[Дисциплины];
GO
